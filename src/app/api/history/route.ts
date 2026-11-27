import { priceOn } from "@/lib/sample";
import { historyQuery, parseQuery } from "@/lib/schemas";
import { bad, coingeckoHeaders, limited, ok, safeFetchJson } from "@/lib/server/security";
import { snapshot } from "@/lib/snapshot";

/** USD daily close for one coin on one day: /api/history?coin=ethereum&date=2025-06-01 */
export async function GET(req: Request) {
  const block = limited(req, "history", 40);
  if (block) return block;
  const q = parseQuery(historyQuery, req);
  if (!q.ok) return bad(q.error);
  const { coin, date } = q.data;
  const [y, m, d] = date.split("-");
  try {
    const json = await safeFetchJson<{ market_data?: { current_price?: { usd?: number } } }>(
      `https://api.coingecko.com/api/v3/coins/${coin}/history?date=${d}-${m}-${y}&localization=false`,
      { headers: coingeckoHeaders(), revalidate: 86_400 },
    );
    const usd = json.market_data?.current_price?.usd;
    if (!(typeof usd === "number" && usd > 0)) throw new Error("no price");
    return ok({ source: "live", coin, date, usd }, 86_400);
  } catch {
    // Bundled closes cover BTC, ETH and SOL for the last year
    const inSnapshot = coin in snapshot.coins && date >= snapshot.coins.bitcoin[0][0];
    if (!inSnapshot) return bad(`No price for ${coin} on ${date} right now. Try again later or enter it by hand.`, 502);
    return ok({ source: "snapshot", coin, date, usd: priceOn(coin as keyof typeof snapshot.coins, date) }, 86_400);
  }
}
