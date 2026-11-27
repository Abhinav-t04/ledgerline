import { NextResponse } from "next/server";
import { snapshot } from "@/lib/snapshot";
import type { PricePoint } from "@/lib/backtest";

const CG = "https://api.coingecko.com/api/v3";

function cgHeaders(): HeadersInit {
  const key = process.env.COINGECKO_API_KEY;
  return key ? { "x-cg-demo-api-key": key, accept: "application/json" } : { accept: "application/json" };
}

/** Daily USD closes for the last 365 days. Falls back to the bundled snapshot. */
export async function GET(req: Request) {
  const coin = new URL(req.url).searchParams.get("coin") ?? "";
  if (!/^[a-z0-9-]{2,64}$/.test(coin)) return NextResponse.json({ error: "Invalid coin id" }, { status: 400 });

  try {
    const res = await fetch(`${CG}/coins/${coin}/market_chart?vs_currency=usd&days=365&interval=daily`, {
      headers: cgHeaders(),
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`CoinGecko ${res.status}`);
    const json = (await res.json()) as { prices: [number, number][] };
    const byDay = new Map<string, number>();
    for (const [t, p] of json.prices) byDay.set(new Date(t).toISOString().slice(0, 10), p);
    const prices: PricePoint[] = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b));
    if (prices.length < 2) throw new Error("Not enough data");
    return NextResponse.json({ source: "live", prices });
  } catch (e) {
    const snap = (snapshot.coins as Record<string, PricePoint[]>)[coin];
    if (!snap) return NextResponse.json({ error: `No price data for ${coin}: ${(e as Error).message}` }, { status: 502 });
    return NextResponse.json({ source: "snapshot", fetchedAt: snapshot.fetchedAt, prices: snap });
  }
}
