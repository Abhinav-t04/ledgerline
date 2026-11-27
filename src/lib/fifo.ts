import type { CostMethod, Disposal, FifoResult, Holding, Lot, LotMatch, Tx } from "./types";

const DAY_MS = 86_400_000;
/** Holding period above which a gain counts as long term (US-style default, configurable) */
export const LONG_TERM_DAYS = 365;
/** Amounts below this are treated as zero to avoid float dust */
const EPS = 1e-12;

const round2 = (n: number) => Math.round(n * 100) / 100;

export const METHOD_LABEL: Record<CostMethod, string> = {
  fifo: "FIFO (first in, first out)",
  lifo: "LIFO (last in, first out)",
  hifo: "HIFO (highest cost first)",
  avg: "Average cost",
};

export function sortTxs(txs: Tx[]): Tx[] {
  // Stable: by time, then acquisitions, then disposals, then transfers in (which may return parked lots)
  const order: Record<Tx["type"], number> = { buy: 0, income: 0, sell: 1, transfer_out: 1, transfer_in: 2 };
  return [...txs].sort(
    (a, b) => a.timestamp.localeCompare(b.timestamp) || order[a.type] - order[b.type] || a.id.localeCompare(b.id),
  );
}

/** Order in which a method consumes lots. Ties fall back to oldest first so results are deterministic. */
function pickOrder(q: Lot[], method: CostMethod): number[] {
  const idx = q.map((_, i) => i);
  const byAge = (a: number, b: number) => q[a].acquiredAt.localeCompare(q[b].acquiredAt) || a - b;
  if (method === "lifo") return idx.sort((a, b) => -byAge(a, b));
  if (method === "hifo") return idx.sort((a, b) => q[b].costPerUnit - q[a].costPerUnit || byAge(a, b));
  return idx.sort(byAge); // fifo and avg (avg only uses lots for dates)
}

/**
 * Cost-basis accounting over a ledger. Pure: same input, same output.
 * - fifo / lifo / hifo choose which lots a sale consumes.
 * - avg uses the pool's average cost per unit; lots are still consumed oldest first for holding periods.
 * Own-wallet transfers always move lots oldest first; they are not taxable.
 */
export function computeLedger(txs: Tx[], opts: { method?: CostMethod; longTermDays?: number } = {}): FifoResult {
  const method = opts.method ?? "fifo";
  const longTermDays = opts.longTermDays ?? LONG_TERM_DAYS;
  const lots = new Map<string, Lot[]>(); // asset -> lots (kept in acquisition order)
  const parked = new Map<string, Lot[]>(); // lots moved out to another own wallet
  const disposals: Disposal[] = [];
  const warnings: string[] = [];
  let income = 0;
  let feesPaid = 0;

  const queue = (asset: string) => {
    let q = lots.get(asset);
    if (!q) lots.set(asset, (q = []));
    return q;
  };

  /** Remove `amount` units in the chosen order. Returns the slices taken and any shortfall. */
  const consume = (asset: string, amount: number, m: CostMethod) => {
    const q = queue(asset);
    // Average cost: every unit leaving the pool carries the pool's average cost
    const poolUnits = q.reduce((s, l) => s + l.amount, 0);
    const avgCost = poolUnits > EPS ? q.reduce((s, l) => s + l.amount * l.costPerUnit, 0) / poolUnits : 0;
    const avgGross = poolUnits > EPS ? q.reduce((s, l) => s + l.amount * l.grossPerUnit, 0) / poolUnits : 0;
    let left = amount;
    const taken: Lot[] = [];
    for (const i of pickOrder(q, m)) {
      if (left <= EPS) break;
      const lot = q[i];
      const take = Math.min(lot.amount, left);
      taken.push(m === "avg" ? { ...lot, amount: take, costPerUnit: avgCost, grossPerUnit: avgGross } : { ...lot, amount: take });
      lot.amount -= take;
      left -= take;
    }
    const rest = q.filter((l) => l.amount > EPS);
    // Average cost: what stays in the pool keeps the pool's average, not each lot's own price
    if (m === "avg") for (const l of rest) Object.assign(l, { costPerUnit: avgCost, grossPerUnit: avgGross });
    lots.set(asset, rest);
    return { taken, shortfall: left > EPS ? left : 0 };
  };

  const addLot = (lot: Lot) => {
    const q = queue(lot.asset);
    q.push(lot);
    q.sort((a, b) => a.acquiredAt.localeCompare(b.acquiredAt));
  };

  for (const tx of sortTxs(txs)) {
    if (!(tx.amount > 0)) {
      warnings.push(`Skipped ${tx.id}: amount must be positive`);
      continue;
    }
    feesPaid += tx.feeUsd || 0;

    switch (tx.type) {
      case "buy":
      case "income": {
        if (tx.priceUsd == null) warnings.push(`${tx.asset} ${tx.type} on ${tx.timestamp.slice(0, 10)} has no price; cost basis set to 0`);
        const gross = (tx.priceUsd ?? 0) * tx.amount;
        if (tx.type === "income") income += gross;
        const basis = gross + (tx.type === "buy" ? tx.feeUsd || 0 : 0);
        addLot({ asset: tx.asset, acquiredAt: tx.timestamp, amount: tx.amount, costPerUnit: basis / tx.amount, grossPerUnit: gross / tx.amount, sourceTxId: tx.id });
        break;
      }
      case "transfer_in": {
        const p = parked.get(tx.asset);
        let left = tx.amount;
        while (p?.length && left > EPS) {
          const lot = p[0];
          const take = Math.min(lot.amount, left);
          addLot({ ...lot, amount: take });
          lot.amount -= take;
          left -= take;
          if (lot.amount <= EPS) p.shift();
        }
        if (left > EPS) {
          if (tx.priceUsd == null) warnings.push(`${tx.asset} transfer in on ${tx.timestamp.slice(0, 10)} has unknown cost basis; set to 0`);
          addLot({ asset: tx.asset, acquiredAt: tx.timestamp, amount: left, costPerUnit: tx.priceUsd ?? 0, grossPerUnit: tx.priceUsd ?? 0, sourceTxId: tx.id });
        }
        break;
      }
      case "transfer_out": {
        const { taken, shortfall } = consume(tx.asset, tx.amount, "fifo");
        const p = parked.get(tx.asset) ?? [];
        p.push(...taken);
        p.sort((a, b) => a.acquiredAt.localeCompare(b.acquiredAt));
        parked.set(tx.asset, p);
        if (shortfall) warnings.push(`${tx.asset} transfer out on ${tx.timestamp.slice(0, 10)} exceeds holdings by ${fmt(shortfall)}`);
        break;
      }
      case "sell": {
        if (tx.priceUsd == null) {
          warnings.push(`Skipped sell ${tx.id}: no price`);
          break;
        }
        const { taken, shortfall } = consume(tx.asset, tx.amount, method);
        if (shortfall) warnings.push(`${tx.asset} sell on ${tx.timestamp.slice(0, 10)} exceeds holdings by ${fmt(shortfall)}; missing units use 0 basis`);
        const fee = tx.feeUsd || 0;
        const grossProceeds = tx.priceUsd * tx.amount;
        const proceeds = grossProceeds - fee;
        const sold = Date.parse(tx.timestamp);
        const slices: Omit<Lot, "asset">[] = shortfall
          ? [...taken, { acquiredAt: tx.timestamp, amount: shortfall, costPerUnit: 0, grossPerUnit: 0, sourceTxId: "unmatched" }]
          : taken;
        const matches: LotMatch[] = slices.map((l) => {
          const share = l.amount / tx.amount;
          const cost = l.amount * l.costPerUnit;
          const days = Math.max(0, Math.floor((sold - Date.parse(l.acquiredAt)) / DAY_MS));
          return {
            lotTxId: l.sourceTxId,
            acquiredAt: l.acquiredAt,
            amount: l.amount,
            cost,
            grossCost: l.amount * l.grossPerUnit,
            proceeds: proceeds * share,
            grossProceeds: grossProceeds * share,
            gain: proceeds * share - cost,
            holdingDays: days,
            term: days > longTermDays ? "long" : "short",
          };
        });
        const costBasis = matches.reduce((s, m) => s + m.cost, 0);
        const terms = new Set(matches.map((m) => m.term));
        disposals.push({
          txId: tx.id,
          asset: tx.asset,
          disposedAt: tx.timestamp,
          amount: tx.amount,
          proceeds: round2(proceeds),
          costBasis: round2(costBasis),
          gain: round2(proceeds - costBasis),
          holdingDays: Math.max(0, ...matches.map((m) => m.holdingDays)),
          term: terms.size > 1 ? "mixed" : terms.has("long") ? "long" : "short",
          unmatched: shortfall,
          matches,
          priceUsd: tx.priceUsd,
          feeUsd: fee,
        });
        break;
      }
    }
  }

  const openLots = [...lots.values()].flat().filter((l) => l.amount > EPS);
  const holdingsMap = new Map<string, Holding>();
  for (const l of openLots) {
    const h = holdingsMap.get(l.asset) ?? { asset: l.asset, amount: 0, costBasis: 0, avgCost: 0 };
    h.amount += l.amount;
    h.costBasis += l.amount * l.costPerUnit;
    holdingsMap.set(l.asset, h);
  }
  const holdings = [...holdingsMap.values()]
    .map((h) => ({ ...h, costBasis: round2(h.costBasis), avgCost: h.amount ? h.costBasis / h.amount : 0 }))
    .sort((a, b) => b.costBasis - a.costBasis);

  // One point per day: several sales on the same date are summed
  let cum = 0;
  const realizedSeries: FifoResult["realizedSeries"] = [];
  for (const d of disposals) {
    cum += d.gain;
    const date = d.disposedAt.slice(0, 10);
    const last = realizedSeries.at(-1);
    if (last?.date === date) last.cumulative = round2(cum);
    else realizedSeries.push({ date, cumulative: round2(cum) });
  }

  const byTerm = (t: "short" | "long") => round2(disposals.flatMap((d) => d.matches).filter((m) => m.term === t).reduce((s, m) => s + m.gain, 0));

  return {
    method,
    disposals,
    holdings,
    openLots,
    realizedGain: round2(disposals.reduce((s, d) => s + d.gain, 0)),
    shortTermGain: byTerm("short"),
    longTermGain: byTerm("long"),
    income: round2(income),
    feesPaid: round2(feesPaid),
    realizedSeries,
    warnings,
  };
}

/** Back-compatible FIFO entry point */
export const computeFifo = (txs: Tx[], opts: { longTermDays?: number } = {}) => computeLedger(txs, { ...opts, method: "fifo" });

/** Realized gain under every method, for a side-by-side comparison. Optional date filter (inclusive, YYYY-MM-DD). */
export function compareMethods(txs: Tx[], range?: { from: string; to: string }) {
  return (Object.keys(METHOD_LABEL) as CostMethod[]).map((method) => {
    const r = computeLedger(txs, { method });
    const ds = range ? r.disposals.filter((d) => d.disposedAt.slice(0, 10) >= range.from && d.disposedAt.slice(0, 10) <= range.to) : r.disposals;
    return {
      method,
      realized: round2(ds.reduce((s, d) => s + d.gain, 0)),
      gains: round2(ds.flatMap((d) => d.matches).filter((m) => m.gain > 0).reduce((s, m) => s + m.gain, 0)),
      losses: round2(ds.flatMap((d) => d.matches).filter((m) => m.gain < 0).reduce((s, m) => s + m.gain, 0)),
      remainingBasis: round2(r.holdings.reduce((s, h) => s + h.costBasis, 0)),
    };
  });
}

const fmt = (n: number) => Number(n.toPrecision(6)).toString();

/** Unrealized PnL given current prices (USD per unit). Assets without a price are skipped. */
export function unrealized(holdings: Holding[], prices: Record<string, number>) {
  let value = 0;
  let basis = 0;
  const rows = holdings.map((h) => {
    const p = prices[h.asset];
    const v = p != null ? h.amount * p : undefined;
    if (v != null) {
      value += v;
      basis += h.costBasis;
    }
    return { ...h, price: p, value: v, pnl: v != null ? v - h.costBasis : undefined };
  });
  return { rows, value: round2(value), basis: round2(basis), pnl: round2(value - basis) };
}
