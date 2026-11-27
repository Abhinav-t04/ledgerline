import { NextResponse } from "next/server";
import { DEMO_ADDRESS, demoWallet } from "@/lib/demo-wallet";
import { isAddress, summarizeWallet, type EthTx, type TokenTx } from "@/lib/wallet";

const API = "https://api.etherscan.io/v2/api";

async function call<T>(params: Record<string, string>, key: string): Promise<T> {
  const qs = new URLSearchParams({ chainid: "1", ...params, apikey: key });
  const res = await fetch(`${API}?${qs}`, { next: { revalidate: 60 }, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Etherscan HTTP ${res.status}`);
  const json = (await res.json()) as { status: string; message: string; result: unknown };
  // status "0" with "No transactions found" is a valid empty answer
  if (json.status === "0" && !/no transactions/i.test(json.message)) throw new Error(String(json.result || json.message));
  return (Array.isArray(json.result) || typeof json.result === "string" ? json.result : []) as T;
}

export async function GET(req: Request) {
  const address = (new URL(req.url).searchParams.get("address") ?? "").trim();
  if (address.toLowerCase() === "demo" || address.toLowerCase() === DEMO_ADDRESS.toLowerCase()) {
    return NextResponse.json({ source: "demo", wallet: demoWallet() });
  }
  if (!isAddress(address)) return NextResponse.json({ error: "Enter a 0x… Ethereum address (40 hex characters)" }, { status: 400 });

  const key = process.env.ETHERSCAN_API_KEY;
  if (!key) {
    return NextResponse.json(
      { error: "Live lookups need ETHERSCAN_API_KEY in .env.local (free at etherscan.io). Try the demo wallet meanwhile." },
      { status: 503 },
    );
  }
  try {
    const base = { module: "account", address, page: "1", offset: "200", sort: "desc" };
    const [balance, txs, tokens] = await Promise.all([
      call<string>({ module: "account", action: "balance", address, tag: "latest" }, key),
      call<EthTx[]>({ ...base, action: "txlist" }, key),
      call<TokenTx[]>({ ...base, action: "tokentx" }, key),
    ]);
    return NextResponse.json({ source: "etherscan", wallet: summarizeWallet(address, String(balance), txs, tokens) });
  } catch (e) {
    return NextResponse.json({ error: `Etherscan error: ${(e as Error).message}` }, { status: 502 });
  }
}
