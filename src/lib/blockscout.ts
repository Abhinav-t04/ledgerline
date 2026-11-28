import type { EthTx, TokenTx } from "./wallet";

/** Blockscout REST v2 rows (public instance, no API key). Only the fields we read. */
interface BsAddr { hash?: string | null }
export interface BsTx {
  hash: string;
  timestamp: string; // ISO
  from?: BsAddr | null;
  to?: BsAddr | null;
  value?: string;
  status?: string | null; // "ok" | "error"
  result?: string | null;
  fee?: { value?: string } | null;
}
export interface BsTransfer {
  transaction_hash?: string;
  timestamp?: string;
  from?: BsAddr | null;
  to?: BsAddr | null;
  total?: { value?: string; decimals?: string | null } | null;
  token?: { symbol?: string | null; decimals?: string | null; address_hash?: string; address?: string; type?: string } | null;
}

const sec = (iso: string | undefined) => {
  const ms = Date.parse(iso ?? "");
  return Number.isFinite(ms) ? String(Math.floor(ms / 1000)) : "0";
};
const digits = (v: unknown) => (typeof v === "string" && /^\d+$/.test(v) ? v : "0");

/** Normalise Blockscout normal transactions to the Etherscan-shaped rows summarizeWallet reads. */
export function bsTxToEth(rows: BsTx[]): EthTx[] {
  return rows
    .filter((r) => r && typeof r.hash === "string")
    .map((r) => ({
      hash: r.hash,
      timeStamp: sec(r.timestamp),
      from: r.from?.hash ?? "",
      to: r.to?.hash ?? "",
      value: digits(r.value),
      isError: r.status === "error" || (r.result && r.result !== "success" && r.status !== "ok") ? "1" : "0",
      feeWei: digits(r.fee?.value),
    }));
}

/** Normalise ERC-20 transfers. Tokens without a usable symbol or contract are skipped. */
export function bsTransfersToToken(rows: BsTransfer[]): TokenTx[] {
  const out: TokenTx[] = [];
  for (const r of rows) {
    const contract = r.token?.address_hash ?? r.token?.address;
    if (!r.transaction_hash || !contract || !r.token?.symbol) continue;
    if (r.token.type && r.token.type !== "ERC-20") continue;
    out.push({
      hash: r.transaction_hash,
      timeStamp: sec(r.timestamp),
      from: r.from?.hash ?? "",
      to: r.to?.hash ?? "",
      value: digits(r.total?.value),
      tokenSymbol: r.token.symbol.slice(0, 12),
      tokenDecimal: r.token.decimals ?? r.total?.decimals ?? "18",
      contractAddress: contract,
    });
  }
  return out;
}
