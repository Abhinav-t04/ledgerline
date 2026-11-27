import type { PricePoint } from "@/lib/backtest";
import { parseQuery, pricesQuery } from "@/lib/schemas";
import { bad, coingeckoHeaders, limited, ok, safeFetchJson } from "@/lib/server/security";
import { snapshot } from "@/lib/snapshot";

/** Daily USD closes for the last 365 days. Falls back to the bundled snapshot. */
export async function GET(req: Request) {
  const block = limited(req, "prices", 30);
  if (block) return block;
  const q = parseQuery(pricesQuery, req);
  if (!q.ok) return bad(q.error);
  const { coin } = q.data;
  try {
    const json = await safeFetchJson<{ prices: [number, number][] }>(`https://api.coingecko.com/api/v3/coins/${coin}/market_chart?vs_currency=usd&days=365&interval=daily`, {
      headers: coingeckoHeaders(),
      revalidate: 3600,
    });
    const byDay = new Map<string, number>();
    for (const [t, p] of json.prices ?? []) if (Number.isFinite(p)) byDay.set(new Date(t).toISOString().slice(0, 10), p);
    const prices: PricePoint[] = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b));
    if (prices.length < 2) throw new Error("not enough data");
    return ok({ source: "live", prices }, 600);
  } catch {
    const snap = (snapshot.coins as Record<string, PricePoint[]>)[coin];
    if (!snap) return bad(`No price data for ${coin} right now.`, 502);
    return ok({ source: "snapshot", fetchedAt: snapshot.fetchedAt, prices: snap }, 600);
  }
}
