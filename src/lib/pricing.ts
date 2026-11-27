import { COINGECKO_IDS } from "./coins";
import type { Tx } from "./types";

export interface PriceTarget {
  txId: string;
  asset: string;
  coinId: string;
  date: string; // YYYY-MM-DD
}

/** Buys, sells and income without a USD price (e.g. crypto-to-crypto trades). Transfers are left alone. */
export function missingPrices(txs: Tx[]): { targets: PriceTarget[]; unsupported: string[] } {
  const targets: PriceTarget[] = [];
  const unsupported = new Set<string>();
  for (const t of txs) {
    if (t.priceUsd != null || t.type === "transfer_in" || t.type === "transfer_out") continue;
    const coinId = COINGECKO_IDS[t.asset];
    if (!coinId) unsupported.add(t.asset);
    else targets.push({ txId: t.id, asset: t.asset, coinId, date: t.timestamp.slice(0, 10) });
  }
  return { targets, unsupported: [...unsupported].sort() };
}

/** Unique (coin, date) lookups, so each daily price is fetched once */
export const uniqueLookups = (targets: PriceTarget[]) => [...new Map(targets.map((t) => [`${t.coinId}|${t.date}`, { coinId: t.coinId, date: t.date }])).values()];

/** Fill prices from a (coinId|date → USD) map. Marks filled entries so the ledger shows where they came from. */
export function applyPrices(txs: Tx[], prices: Record<string, number>): { txs: Tx[]; filled: number } {
  let filled = 0;
  const out = txs.map((t) => {
    if (t.priceUsd != null || t.type === "transfer_in" || t.type === "transfer_out") return t;
    const id = COINGECKO_IDS[t.asset];
    const p = id ? prices[`${id}|${t.timestamp.slice(0, 10)}`] : undefined;
    if (p == null || !(p > 0)) return t;
    filled++;
    return { ...t, priceUsd: p, priceSource: "filled" as const };
  });
  return { txs: out, filled };
}
