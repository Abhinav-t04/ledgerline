import { COINGECKO_IDS } from "@/lib/coins";
import { snapshotSpot } from "@/lib/sample";
import { parseQuery, spotQuery } from "@/lib/schemas";
import { bad, coingeckoHeaders, limited, ok, safeFetchJson } from "@/lib/server/security";

/** Current USD price per ticker: /api/spot?tickers=BTC,ETH */
export async function GET(req: Request) {
  const block = limited(req, "spot", 60);
  if (block) return block;
  const q = parseQuery(spotQuery, req);
  if (!q.ok) return bad(q.error);
  const tickers = q.data.tickers;
  const ids = [...new Set(tickers.map((t) => COINGECKO_IDS[t]).filter(Boolean))];
  if (!ids.length) return ok({ source: "none", prices: {} });
  try {
    const json = await safeFetchJson<Record<string, { usd?: number }>>(`https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(",")}&vs_currencies=usd`, {
      headers: coingeckoHeaders(),
      revalidate: 120,
    });
    const prices: Record<string, number> = {};
    for (const t of tickers) {
      const p = json[COINGECKO_IDS[t]]?.usd;
      if (typeof p === "number" && p > 0) prices[t] = p;
    }
    return ok({ source: "live", prices }, 60);
  } catch {
    const fb = snapshotSpot();
    return ok({ source: "snapshot", prices: Object.fromEntries(tickers.filter((t) => fb[t] != null).map((t) => [t, fb[t]])) }, 60);
  }
}
