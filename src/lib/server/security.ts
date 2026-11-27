import "server-only";
import { NextResponse } from "next/server";
import { assertAllowedUrl, createLimiter } from "../net";

/**
 * Server-side guards shared by API routes.
 * - Outbound fetches only to allowlisted HTTPS hosts, no redirects, with a timeout and a size cap (no SSRF, no hangs).
 * - In-memory token-bucket rate limit per client IP and route (per server instance; use a shared store when scaling out).
 * - Uniform JSON errors that never echo upstream bodies or secrets.
 */
const MAX_BYTES = 5 * 1024 * 1024;

export async function safeFetchJson<T>(url: string, opts: { timeoutMs?: number; revalidate?: number; headers?: HeadersInit } = {}): Promise<T> {
  const u = assertAllowedUrl(url);
  const res = await fetch(u, { headers: opts.headers, redirect: "error", signal: AbortSignal.timeout(opts.timeoutMs ?? 8000), next: { revalidate: opts.revalidate ?? 60 } });
  if (!res.ok) throw new Error(`upstream ${res.status}`);
  if (Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) throw new Error("upstream too large");
  const text = await res.text();
  if (text.length > MAX_BYTES) throw new Error("upstream too large");
  return JSON.parse(text) as T;
}

const limiters = new Map<string, ReturnType<typeof createLimiter>>();

export function limited(req: Request, route: string, perMinute = 30): NextResponse | null {
  let l = limiters.get(route);
  if (!l) limiters.set(route, (l = createLimiter(perMinute, 60_000)));
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
  const r = l(ip);
  if (r.ok) return null;
  return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429, headers: { "Retry-After": String(r.retryAfter), "Cache-Control": "no-store" } });
}

export const bad = (message: string, status = 400) => NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });

export const ok = (body: unknown, cacheSeconds = 0) =>
  NextResponse.json(body, { headers: { "Cache-Control": cacheSeconds ? `public, max-age=${cacheSeconds}, stale-while-revalidate=${cacheSeconds}` : "no-store" } });

export function coingeckoHeaders(): HeadersInit {
  const key = process.env.COINGECKO_API_KEY;
  return key ? { accept: "application/json", "x-cg-demo-api-key": key } : { accept: "application/json" };
}
