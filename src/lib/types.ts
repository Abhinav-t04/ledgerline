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
  /** Import batch this entry came from (for one-click undo) */
  batchId?: string;
  /** Where priceUsd came from when it wasn't in the source file */
  priceSource?: "filled";
}

export type CostMethod = "fifo" | "lifo" | "hifo" | "avg";

export interface Lot {
  asset: string;
  acquiredAt: string;
  amount: number; // remaining units
  costPerUnit: number; // USD, includes acquisition fee
  /** USD per unit without the acquisition fee (India allows only this as cost) */
  grossPerUnit: number;
  sourceTxId: string;
}

/** One lot (or part of a lot) consumed by a sale: the audit trail */
export interface LotMatch {
  lotTxId: string;
  acquiredAt: string;
  amount: number;
  /** Cost including acquisition fee, USD */
  cost: number;
  /** Cost without fee, USD */
  grossCost: number;
  /** Share of the sale's net proceeds, USD */
  proceeds: number;
  /** Share of the sale's gross proceeds (before sale fee), USD */
  grossProceeds: number;
  gain: number;
  holdingDays: number;
  term: "short" | "long";
}

export interface Disposal {
  txId: string;
  asset: string;
  disposedAt: string;
  amount: number;
  proceeds: number;
  costBasis: number;
  gain: number;
  /** Days held, for the oldest lot consumed */
  holdingDays: number;
  term: "short" | "long" | "mixed";
  /** Units sold that had no matching lot (basis treated as 0) */
  unmatched: number;
  /** Which lots this sale used */
  matches: LotMatch[];
  /** Sale price per unit before fees, USD */
  priceUsd: number;
  feeUsd: number;
}

export interface Holding {
  asset: string;
  amount: number;
  costBasis: number;
  avgCost: number;
}

export interface FifoResult {
  method: CostMethod;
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
