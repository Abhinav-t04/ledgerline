import { z } from "zod";

/** Input validation for every API route: strict shapes, bounded sizes, no free-form passthrough. */
export const coinId = z.string().regex(/^[a-z0-9-]{2,64}$/, "Invalid coin id");
export const isoDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .refine((d) => !Number.isNaN(Date.parse(d)) && d >= "2009-01-03" && d <= new Date().toISOString().slice(0, 10), "Date out of range");

export const pricesQuery = z.object({ coin: coinId });
export const historyQuery = z.object({ coin: coinId, date: isoDay });
export const spotQuery = z.object({
  tickers: z
    .string()
    .max(600)
    .transform((s) => [...new Set(s.split(",").map((t) => t.trim().toUpperCase()).filter(Boolean))])
    .pipe(z.array(z.string().regex(/^[A-Z0-9]{1,12}$/)).max(50)),
});
export const walletQuery = z.object({ address: z.string().trim().max(64) });
export const fxQuery = z.object({ from: isoDay, to: isoDay }).refine((q) => q.from <= q.to, "from must be before to");

export function parseQuery<T extends z.ZodTypeAny>(schema: T, req: Request): { ok: true; data: z.infer<T> } | { ok: false; error: string } {
  const r = schema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  return r.success ? { ok: true, data: r.data } : { ok: false, error: r.error.issues[0]?.message ?? "Invalid request" };
}
