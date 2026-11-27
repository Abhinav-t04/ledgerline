import { snapshot } from "./snapshot";
import type { Tx, TxType } from "./types";

type Coin = keyof typeof snapshot.coins;
const ticker: Record<Coin, string> = { bitcoin: "BTC", ethereum: "ETH", solana: "SOL" };

export function priceOn(coin: Coin, date: string): number {
  const p = snapshot.coins[coin];
  const hit = p.find(([d]) => d >= date) ?? p.at(-1)!;
  return hit[1];
}

/**
 * Demo ledger. Trades are made up for the demo; prices are real CoinGecko daily closes
 * from the bundled snapshot, so the gains shown are what these trades would have made.
 */
const PLAN: [string, TxType, Coin, number, number][] = [
  // date, type, coin, amount, fee USD
  ["2025-12-01", "buy", "ethereum", 1.2, 4.5],
  ["2025-12-15", "income", "ethereum", 0.004, 0],
  ["2026-01-15", "buy", "solana", 12, 2],
  ["2026-01-15", "income", "ethereum", 0.004, 0],
  ["2026-01-15", "sell", "ethereum", 0.5, 2.5],
  ["2026-02-15", "income", "ethereum", 0.004, 0],
  ["2026-03-01", "buy", "bitcoin", 0.05, 6],
  ["2026-04-10", "transfer_out", "solana", 5, 0],
  ["2026-04-11", "transfer_in", "solana", 5, 0],
  ["2026-06-07", "buy", "solana", 10, 1.5],
  ["2026-07-01", "buy", "bitcoin", 0.05, 5],
  ["2026-07-01", "sell", "ethereum", 0.3, 1.5],
  ["2026-10-01", "sell", "bitcoin", 0.06, 8],
  ["2026-10-01", "sell", "solana", 8, 1.5],
];

export function sampleLedger(): Tx[] {
  return PLAN.map(([date, type, coin, amount, fee], i) => ({
    id: `sample-${i}`,
    timestamp: `${date}T12:00:00.000Z`,
    type,
    asset: ticker[coin],
    amount,
    priceUsd: type.startsWith("transfer") ? undefined : priceOn(coin, date),
    feeUsd: fee,
    source: "sample" as const,
    note: type.startsWith("transfer") ? "Exchange → own wallet (sample)" : "Sample trade",
  }));
}

/** Last snapshot price per ticker, used when live prices are unavailable */
export function snapshotSpot(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of Object.keys(ticker) as Coin[]) out[ticker[c]] = snapshot.coins[c].at(-1)![1];
  return out;
}
