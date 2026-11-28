/** Pure helpers behind the server guards (kept framework-free so they can be unit-tested). */

export const ALLOWED_HOSTS = new Set(["api.coingecko.com", "api.etherscan.io", "eth.blockscout.com", "api.frankfurter.dev"]);

export function assertAllowedUrl(url: string): URL {
  const u = new URL(url);
  if (u.protocol !== "https:" || !ALLOWED_HOSTS.has(u.hostname) || u.username || u.password || (u.port && u.port !== "443")) {
    throw new Error(`Blocked outbound URL host ${u.hostname}`);
  }
  return u;
}

type Bucket = { tokens: number; at: number };

/** Token bucket: `limit` requests per `windowMs`, refilling smoothly. One instance per process. */
export function createLimiter(limit: number, windowMs: number, now: () => number = Date.now) {
  const buckets = new Map<string, Bucket>();
  return (key: string): { ok: boolean; retryAfter: number } => {
    const t = now();
    const b = buckets.get(key) ?? { tokens: limit, at: t };
    b.tokens = Math.min(limit, b.tokens + ((t - b.at) / windowMs) * limit);
    b.at = t;
    if (buckets.size > 10_000) buckets.clear(); // bound memory under abuse
    buckets.set(key, b);
    if (b.tokens < 1) return { ok: false, retryAfter: Math.max(1, Math.ceil(((1 - b.tokens) * windowMs) / limit / 1000)) };
    b.tokens -= 1;
    return { ok: true, retryAfter: 0 };
  };
}
