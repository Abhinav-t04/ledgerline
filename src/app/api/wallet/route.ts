import { DEMO_ADDRESS, demoWallet } from "@/lib/demo-wallet";
import { parseQuery, walletQuery } from "@/lib/schemas";
import { bad, limited, ok, safeFetchJson } from "@/lib/server/security";
import { isAddress, summarizeWallet, type EthTx, type TokenTx } from "@/lib/wallet";

const API = "https://api.etherscan.io/v2/api";

async function call<T>(params: Record<string, string>, key: string): Promise<T> {
  const qs = new URLSearchParams({ chainid: "1", ...params, apikey: key });
  const json = await safeFetchJson<{ status: string; message: string; result: unknown }>(`${API}?${qs}`, { timeoutMs: 10_000, revalidate: 60 });
  // status "0" with "No transactions found" is a valid empty answer
  if (json.status === "0" && !/no transactions/i.test(json.message)) throw new Error("etherscan error");
  return (Array.isArray(json.result) || typeof json.result === "string" ? json.result : []) as T;
}

export async function GET(req: Request) {
  const q = parseQuery(walletQuery, req);
  if (!q.ok) return bad(q.error);
  const address = q.data.address;
  if (address.toLowerCase() === "demo" || address.toLowerCase() === DEMO_ADDRESS.toLowerCase()) return ok({ source: "demo", wallet: demoWallet() });

  const block = limited(req, "wallet", 10); // live lookups spend the API key's quota
  if (block) return block;
  if (!isAddress(address)) return bad("Enter a 0x… Ethereum address (40 hex characters)");
  const key = process.env.ETHERSCAN_API_KEY;
  if (!key) return bad("Live lookups need ETHERSCAN_API_KEY in .env.local (free at etherscan.io). Try the demo wallet meanwhile.", 503);
  try {
    const base = { module: "account", address, page: "1", offset: "200", sort: "desc" };
    const [balance, txs, tokens] = await Promise.all([
      call<string>({ module: "account", action: "balance", address, tag: "latest" }, key),
      call<EthTx[]>({ ...base, action: "txlist" }, key),
      call<TokenTx[]>({ ...base, action: "tokentx" }, key),
    ]);
    return ok({ source: "etherscan", wallet: summarizeWallet(address, String(balance), txs, tokens) });
  } catch {
    // Never echo the upstream message: it can include request details
    return bad("Etherscan didn't answer. Check the address or try again in a minute.", 502);
  }
}
