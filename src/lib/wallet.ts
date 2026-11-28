import { STABLES } from "./csv";
import { COINGECKO_IDS } from "./coins";
import type { Tx } from "./types";

/** Subset of Etherscan V2 `account/txlist` rows we use */
export interface EthTx {
  hash: string;
  timeStamp: string; // unix seconds
  from: string;
  to: string;
  value: string; // wei
  isError?: string;
  gasUsed?: string;
  gasPrice?: string;
  /** Total fee in wei when the provider reports it directly (Blockscout). */
  feeWei?: string;
}

/** Subset of Etherscan V2 `account/tokentx` rows */
export interface TokenTx extends EthTx {
  tokenSymbol: string;
  tokenDecimal: string;
  contractAddress: string;
}

export interface WalletSummary {
  address: string;
  ethBalance: number;
  tokens: { symbol: string; contract: string; balance: number }[];
  transfers: {
    hash: string;
    timestamp: string;
    direction: "in" | "out" | "self";
    asset: string;
    amount: number;
    counterparty: string;
    feeEth: number;
  }[];
}

export const isAddress = (a: string) => /^0x[a-fA-F0-9]{40}$/.test(a.trim());

/** Convert an integer string in base units to a decimal number. Uses BigInt to avoid float loss on large values. */
export function fromUnits(raw: string, decimals: number): number {
  if (!/^\d+$/.test(raw)) return 0;
  const big = BigInt(raw);
  const base = 10n ** BigInt(decimals);
  const whole = big / base;
  const frac = big % base;
  return Number(whole) + Number(frac) / Number(base);
}

const iso = (sec: string) => new Date(Number(sec) * 1000).toISOString();

export function summarizeWallet(address: string, ethBalanceWei: string, txs: EthTx[], tokenTxs: TokenTx[]): WalletSummary {
  const me = address.toLowerCase();
  const dir = (from: string, to: string) =>
    from.toLowerCase() === me && to.toLowerCase() === me ? "self" : from.toLowerCase() === me ? "out" : "in";

  const transfers: WalletSummary["transfers"] = [];
  for (const t of txs) {
    if (t.isError === "1") continue;
    const amount = fromUnits(t.value, 18);
    const d = dir(t.from, t.to ?? "");
    const feeEth =
      d === "in" ? 0 : t.feeWei ? fromUnits(t.feeWei, 18) : t.gasUsed && t.gasPrice ? fromUnits((BigInt(t.gasUsed) * BigInt(t.gasPrice)).toString(), 18) : 0;
    if (amount === 0 && feeEth === 0) continue;
    transfers.push({ hash: t.hash, timestamp: iso(t.timeStamp), direction: d, asset: "ETH", amount, counterparty: d === "out" ? t.to : t.from, feeEth });
  }

  const tokenBal = new Map<string, { symbol: string; contract: string; balance: number }>();
  for (const t of tokenTxs) {
    const amount = fromUnits(t.value, Number(t.tokenDecimal || 18));
    const d = dir(t.from, t.to);
    const symbol = (t.tokenSymbol || "TOKEN").toUpperCase();
    const key = t.contractAddress.toLowerCase();
    const cur = tokenBal.get(key) ?? { symbol, contract: key, balance: 0 };
    if (d === "in") cur.balance += amount;
    if (d === "out") cur.balance -= amount;
    tokenBal.set(key, cur);
    transfers.push({ hash: t.hash, timestamp: iso(t.timeStamp), direction: d, asset: symbol, amount, counterparty: d === "out" ? t.to : t.from, feeEth: 0 });
  }

  transfers.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  return {
    address,
    ethBalance: fromUnits(ethBalanceWei, 18),
    tokens: [...tokenBal.values()].filter((t) => t.balance > 1e-9).sort((a, b) => b.balance - a.balance),
    transfers,
  };
}

/** Assets Ledgerline can price. Everything else in a wallet is shown but not imported. */
export const isTracked = (asset: string) => asset === "ETH" || asset in COINGECKO_IDS;

/** Map wallet transfers to ledger entries. On-chain moves are treated as own-wallet transfers (not taxable). */
export function walletToTxs(w: WalletSummary): Tx[] {
  return w.transfers
    .filter((t) => t.direction !== "self" && t.amount > 0 && !STABLES.has(t.asset) && isTracked(t.asset)) // stablecoins are cash; unpriceable tokens (mostly spam airdrops) are left out
    .map((t, i) => ({
      id: `wallet-${t.hash.slice(0, 10)}-${t.asset}-${i}`,
      timestamp: t.timestamp,
      type: t.direction === "in" ? ("transfer_in" as const) : ("transfer_out" as const),
      asset: t.asset,
      amount: t.amount,
      feeUsd: 0,
      source: "wallet" as const,
      ref: t.hash,
      note: `${t.direction === "in" ? "from" : "to"} ${t.counterparty.slice(0, 6)}…${t.counterparty.slice(-4)}`,
    }));
}
