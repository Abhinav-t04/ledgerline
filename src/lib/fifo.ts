import type { Disposal, FifoResult, Holding, Lot, Tx } from "./types";

const DAY_MS = 86_400_000;
/** Holding period above which a gain counts as long term (US-style rule, configurable) */
export const LONG_TERM_DAYS = 365;
/** Amounts below this are treated as zero to avoid float dust */
const EPS = 1e-12;

const round2 = (n: number) => Math.round(n * 100) / 100;

export function sortTxs(txs: Tx[]): Tx[] {
  // Stable: by time, then acquisitions before disposals at the same instant
  // Acquisitions before disposals at the same instant; a transfer in after the matching transfer out
  const order: Record<Tx["type"], number> = { buy: 0, income: 0, sell: 1, transfer_out: 1, transfer_in: 2 };
  return [...txs].sort(
    (a, b) => a.timestamp.localeCompare(b.timestamp) || order[a.type] - order[b.type] || a.id.localeCompare(b.id),
  );
}

/**
 * Run FIFO cost-basis accounting over a ledger.
 * Pure function: same input, same output. No I/O.
 */
export function computeFifo(txs: Tx[], opts: { longTermDays?: number } = {}): FifoResult {
  const longTermDays = opts.longTermDays ?? LONG_TERM_DAYS;
  const lots = new Map<string, Lot[]>(); // asset -> queue, oldest first
  // Lots moved out to another own wallet wait here until a transfer_in brings them back
  const parkedLots = new Map<string, Lot[]>();
  const disposals: Disposal[] = [];
  const warnings: string[] = [];
  let income = 0;
  let feesPaid = 0;

  const queue = (asset: string) => {
    let q = lots.get(asset);
    if (!q) lots.set(asset, (q = []));
    return q;
  };

  /** Remove `amount` units FIFO. Returns cost removed, earliest acquisition date and any shortfall. */
  const consume = (asset: string, amount: number) => {
    const q = queue(asset);
    let left = amount;
    let cost = 0;
    let earliest: string | undefined;
    const taken: Lot[] = [];
    while (left > EPS && q.length) {
      const lot = q[0];
      earliest ??= lot.acquiredAt;
      const take = Math.min(lot.amount, left);
      cost += take * lot.costPerUnit;
      taken.push({ ...lot, amount: take });
      lot.amount -= take;
      left -= take;
      if (lot.amount <= EPS) q.shift();
    }
    return { cost, earliest, shortfall: left > EPS ? left : 0, taken };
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
        if (tx.priceUsd == null) {
          warnings.push(`${tx.asset} ${tx.type} on ${tx.timestamp.slice(0, 10)} has no price; cost basis set to 0`);
        }
        const gross = (tx.priceUsd ?? 0) * tx.amount;
        if (tx.type === "income") income += gross;
        const basis = gross + (tx.type === "buy" ? tx.feeUsd || 0 : 0);
        queue(tx.asset).push({
          asset: tx.asset,
          acquiredAt: tx.timestamp,
          amount: tx.amount,
          costPerUnit: basis / tx.amount,
          sourceTxId: tx.id,
        });
        break;
      }
      case "transfer_in": {
        // Arrived from another own wallet. If the matching transfer_out moved lots, they were parked; re-add them.
        const parked = parkedLots.get(tx.asset);
        let left = tx.amount;
        while (parked?.length && left > EPS) {
          const lot = parked[0];
          const take = Math.min(lot.amount, left);
          queue(tx.asset).push({ ...lot, amount: take });
          lot.amount -= take;
          left -= take;
          if (lot.amount <= EPS) parked.shift();
        }
        if (left > EPS) {
          // Unknown origin: use price if known, else 0 basis
          if (tx.priceUsd == null) warnings.push(`${tx.asset} transfer in on ${tx.timestamp.slice(0, 10)} has unknown cost basis; set to 0`);
          queue(tx.asset).push({
            asset: tx.asset,
            acquiredAt: tx.timestamp,
            amount: left,
            costPerUnit: tx.priceUsd ?? 0,
            sourceTxId: tx.id,
          });
        }
        queue(tx.asset).sort((a, b) => a.acquiredAt.localeCompare(b.acquiredAt));
        break;
      }
      case "transfer_out": {
        const { taken, shortfall } = consume(tx.asset, tx.amount);
        const p = parkedLots.get(tx.asset) ?? [];
        p.push(...taken);
        parkedLots.set(tx.asset, p);
        if (shortfall) warnings.push(`${tx.asset} transfer out on ${tx.timestamp.slice(0, 10)} exceeds holdings by ${fmt(shortfall)}`);
        break;
      }
      case "sell": {
        if (tx.priceUsd == null) {
          warnings.push(`Skipped sell ${tx.id}: no price`);
          break;
        }
        const { cost, earliest, shortfall } = consume(tx.asset, tx.amount);
        if (shortfall) warnings.push(`${tx.asset} sell on ${tx.timestamp.slice(0, 10)} exceeds holdings by ${fmt(shortfall)}; missing units use 0 basis`);
        const proceeds = tx.priceUsd * tx.amount - (tx.feeUsd || 0);
        const holdingDays = earliest ? Math.floor((Date.parse(tx.timestamp) - Date.parse(earliest)) / DAY_MS) : 0;
        disposals.push({
          txId: tx.id,
          asset: tx.asset,
          disposedAt: tx.timestamp,
          amount: tx.amount,
          proceeds: round2(proceeds),
          costBasis: round2(cost),
          gain: round2(proceeds - cost),
          holdingDays,
          term: holdingDays > longTermDays ? "long" : "short",
          unmatched: shortfall,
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

  const sum = (f: (d: Disposal) => boolean) => round2(disposals.filter(f).reduce((s, d) => s + d.gain, 0));

  return {
    disposals,
    holdings,
    openLots,
    realizedGain: sum(() => true),
    shortTermGain: sum((d) => d.term === "short"),
    longTermGain: sum((d) => d.term === "long"),
    income: round2(income),
    feesPaid: round2(feesPaid),
    realizedSeries,
    warnings,
  };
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
