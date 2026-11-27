/** One normalized ledger entry. Every source (CSV, wallet) is mapped into this shape. */
export type TxType =
  | "buy" // acquire asset for fiat/stablecoin (creates a lot)
  | "sell" // dispose asset for fiat/stablecoin (consumes lots, taxable)
  | "income" // staking, airdrop, reward: lot at fair market value, counted as income
  | "transfer_in" // move between own wallets/exchanges: not taxable, lot keeps basis
  | "transfer_out"; // move out to own wallet: not taxable, removes units from this pool

export type TxSource = "coinbase" | "binance" | "generic" | "wallet" | "sample";

export interface Tx {
  id: string;
  /** ISO 8601 timestamp, UTC */
  timestamp: string;
  type: TxType;
  /** Upper-case ticker, e.g. BTC */
  asset: string;
  /** Units of asset, always positive */
  amount: number;
  /** USD price per unit at the time, if known */
  priceUsd?: number;
  /** Fee in USD, always positive. Added to basis on buys, subtracted from proceeds on sells */
  feeUsd: number;
  source: TxSource;
  note?: string;
  /** e.g. tx hash for on-chain entries */
  ref?: string;
}

export interface Lot {
  asset: string;
  acquiredAt: string;
  amount: number; // remaining units
  costPerUnit: number; // USD, includes acquisition fee
  sourceTxId: string;
}

export interface Disposal {
  txId: string;
  asset: string;
  disposedAt: string;
  amount: number;
  proceeds: number;
  costBasis: number;
  gain: number;
  /** Days held, for the earliest lot consumed */
  holdingDays: number;
  term: "short" | "long";
  /** Units sold that had no matching lot (basis treated as 0) */
  unmatched: number;
}

export interface Holding {
  asset: string;
  amount: number;
  costBasis: number;
  avgCost: number;
}

export interface FifoResult {
  disposals: Disposal[];
  holdings: Holding[];
  openLots: Lot[];
  realizedGain: number;
  shortTermGain: number;
  longTermGain: number;
  income: number;
  feesPaid: number;
  /** Cumulative realized gain after each disposal date */
  realizedSeries: { date: string; cumulative: number }[];
  warnings: string[];
}
