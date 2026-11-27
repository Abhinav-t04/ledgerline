import raw from "@/data/fx-usd-inr.json";

export type Currency = "USD" | "INR";
export type RateTable = [string, number][]; // [YYYY-MM-DD, INR per USD], sorted

/** Bundled ECB reference rates (via Frankfurter), so INR mode works offline */
export const FX_SNAPSHOT = raw as unknown as { source: string; fetchedAt: string; pair: string; rates: RateTable };

export function mergeRates(...tables: RateTable[]): RateTable {
  const m = new Map<string, number>();
  for (const t of tables) for (const [d, r] of t) if (r > 0) m.set(d, r);
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
}

/**
 * INR per USD on a date: that day's reference rate, or the most recent one before it
 * (no rates on weekends and holidays). Dates before the table use the first rate and are flagged.
 */
export function rateOn(table: RateTable, isoDate: string): { rate: number; date: string; exact: boolean; outside: boolean } {
  const d = isoDate.slice(0, 10);
  if (!table.length) throw new Error("No exchange rates loaded");
  if (d < table[0][0]) return { rate: table[0][1], date: table[0][0], exact: false, outside: true };
  let lo = 0;
  let hi = table.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (table[mid][0] <= d) lo = mid;
    else hi = mid - 1;
  }
  const [date, rate] = table[lo];
  const ageDays = (Date.parse(d) - Date.parse(date)) / 86_400_000;
  return { rate, date, exact: date === d, outside: ageDays > 7 };
}

/** Converter for display: USD amount on a date → chosen currency */
export function converter(table: RateTable, currency: Currency) {
  return (usd: number, isoDate: string) => (currency === "USD" ? usd : usd * rateOn(table, isoDate).rate);
}
