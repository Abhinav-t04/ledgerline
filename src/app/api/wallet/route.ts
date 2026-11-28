import { DEMO_ADDRESS, demoWallet } from "@/lib/demo-wallet";
import { bsTransfersToToken, bsTxToEth, type BsTransfer, type BsTx } from "@/lib/blockscout";
import { parseQuery, walletQuery } from "@/lib/schemas";
import { pickProvider } from "@/lib/server/provider";
import { bad, limited, ok, safeFetchJson } from "@/lib/server/security";
import { isAddress, summarizeWallet, type EthTx, type TokenTx } from "@/lib/wallet";

const ETHERSCAN = "https://api.etherscan.io/v2/api";
const BLOCKSCOUT = "https://eth.blockscout.com/api/v2";
const PAGES = 4; // Blockscout pages hold 50 rows: up to 200 transfers of each kind

async function viaEtherscan(address: string, key: string) {
  const call = async <T,>(params: Record<string, string>): Promise<T> => {
    const qs = new URLSearchParams({ chainid: "1", ...params, apikey: key });
    const json = await safeFetchJson<{ status: string; message: string; result: unknown }>(`${ETHERSCAN}?${qs}`, { timeoutMs: 10_000, revalidate: 60 });
    // status "0" with "No transactions found" is a valid empty answer
    if (json.status === "0" && !/no transactions/i.test(json.message)) throw new Error("etherscan error");
    return (Array.isArray(json.result) || typeof json.result === "string" ? json.result : []) as T;
  };
  const base = { module: "account", address, page: "1", offset: "200", sort: "desc" };
  const [balance, txs, tokens] = await Promise.all([
    call<string>({ module: "account", action: "balance", address, tag: "latest" }),
    call<EthTx[]>({ ...base, action: "txlist" }),
    call<TokenTx[]>({ ...base, action: "tokentx" }),
  ]);
  return summarizeWallet(address, String(balance), txs, tokens);
}

/** Follow Blockscout's cursor pagination (next_page_params) up to PAGES pages. */
async function bsPages<T>(path: string): Promise<T[]> {
  const rows: T[] = [];
  let cursor = "";
  for (let i = 0; i < PAGES; i++) {
    const json = await safeFetchJson<{ items?: T[]; next_page_params?: Record<string, string | number | null> | null }>(`${BLOCKSCOUT}${path}${cursor}`, { timeoutMs: 10_000, revalidate: 60 });
    rows.push(...(json.items ?? []));
    const next = json.next_page_params;
    if (!next) break;
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v != null && /^[a-z_]+$/.test(k)) qs.set(k, String(v));
    cursor = (path.includes("?") ? "&" : "?") + qs.toString();
  }
  return rows;
}

async function viaBlockscout(address: string) {
  const [info, txs, transfers] = await Promise.all([
    safeFetchJson<{ coin_balance?: string | null }>(`${BLOCKSCOUT}/addresses/${address}`, { timeoutMs: 10_000, revalidate: 60 }),
    bsPages<BsTx>(`/addresses/${address}/transactions`),
    bsPages<BsTransfer>(`/addresses/${address}/token-transfers?type=ERC-20`),
  ]);
  const bal = /^\d+$/.test(info.coin_balance ?? "") ? (info.coin_balance as string) : "0";
  return summarizeWallet(address, bal, bsTxToEth(txs), bsTransfersToToken(transfers));
}

export async function GET(req: Request) {
  const q = parseQuery(walletQuery, req);
  if (!q.ok) return bad(q.error);
  const address = q.data.address;
  if (address.toLowerCase() === "demo" || address.toLowerCase() === DEMO_ADDRESS.toLowerCase()) return ok({ source: "demo", wallet: demoWallet() });

  const block = limited(req, "wallet", 10); // live lookups spend upstream quota
  if (block) return block;
  if (!isAddress(address)) return bad("Enter a 0x… Ethereum address (40 hex characters)");
  const provider = pickProvider(process.env);
  try {
    const wallet = provider === "etherscan" ? await viaEtherscan(address, process.env.ETHERSCAN_API_KEY as string) : await viaBlockscout(address);
    return ok({ source: provider, wallet });
  } catch {
    // Never echo the upstream message: it can include request details
    return bad(`${provider === "etherscan" ? "Etherscan" : "Blockscout"} didn't answer. Check the address or try again in a minute.`, 502);
  }
}
