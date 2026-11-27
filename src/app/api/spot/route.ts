import { NextResponse } from "next/server";
import { COINGECKO_IDS } from "@/lib/coins";
import { snapshotSpot } from "@/lib/sample";

/** Current USD price per ticker: /api/spot?tickers=BTC,ETH */
export async function GET(req: Request) {
  const tickers = (new URL(req.url).searchParams.get("tickers") ?? "")
    .split(",")
    .map((t) => t.trim().toUpperCase())
    .filter((t) => /^[A-Z0-9]{1,12}$/.test(t))
    .slice(0, 50);
  const ids = tickers.map((t) => COINGECKO_IDS[t]).filter(Boolean);
  const fallback = snapshotSpot();

  if (!ids.length) return NextResponse.json({ source: "none", prices: {} });
  try {
    const key = process.env.COINGECKO_API_KEY;
    const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(",")}&vs_currencies=usd`, {
      headers: key ? { "x-cg-demo-api-key": key } : {},
      next: { revalidate: 120 },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) throw new Error(String(res.status));
    const json = (await res.json()) as Record<string, { usd?: number }>;
    const prices: Record<string, number> = {};
    for (const t of tickers) {
      const p = json[COINGECKO_IDS[t]]?.usd;
      if (p != null) prices[t] = p;
    }
    return NextResponse.json({ source: "live", prices });
  } catch {
    const prices = Object.fromEntries(tickers.filter((t) => fallback[t] != null).map((t) => [t, fallback[t]]));
    return NextResponse.json({ source: "snapshot", prices });
  }
}
