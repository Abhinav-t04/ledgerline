import { FX_SNAPSHOT, mergeRates, type RateTable } from "@/lib/fx";
import { fxQuery, parseQuery } from "@/lib/schemas";
import { bad, limited, ok, safeFetchJson } from "@/lib/server/security";

/** INR per USD reference rates (ECB via Frankfurter) for a date range, merged with the bundled snapshot. */
export async function GET(req: Request) {
  const block = limited(req, "fx", 20);
  if (block) return block;
  const q = parseQuery(fxQuery, req);
  if (!q.ok) return bad(q.error);
  const { from, to } = q.data;
  try {
    const json = await safeFetchJson<{ rates?: Record<string, { INR?: number }> }>(`https://api.frankfurter.dev/v1/${from}..${to}?base=USD&symbols=INR`, { revalidate: 43_200 });
    const live: RateTable = Object.entries(json.rates ?? {})
      .map(([d, r]) => [d, r.INR ?? NaN] as [string, number])
      .filter(([d, r]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && r > 0);
    return ok({ source: "live", rates: mergeRates(FX_SNAPSHOT.rates, live) }, 3600);
  } catch {
    return ok({ source: "snapshot", fetchedAt: FX_SNAPSHOT.fetchedAt, rates: FX_SNAPSHOT.rates }, 3600);
  }
}
