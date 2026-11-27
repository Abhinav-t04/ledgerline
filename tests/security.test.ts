import { describe, expect, it } from "vitest";
import { assertAllowedUrl, createLimiter } from "../src/lib/net";
import { historyQuery, spotQuery, walletQuery } from "../src/lib/schemas";

describe("outbound allowlist", () => {
  it("allows only the known HTTPS APIs", () => {
    expect(assertAllowedUrl("https://api.coingecko.com/api/v3/ping").hostname).toBe("api.coingecko.com");
    for (const bad of ["http://api.coingecko.com/x", "https://evil.example/x", "https://api.coingecko.com.evil.example/", "https://user:pw@api.etherscan.io/", "https://api.etherscan.io:8443/", "https://169.254.169.254/latest/meta-data"]) {
      expect(() => assertAllowedUrl(bad)).toThrow(/Blocked/);
    }
  });
});

describe("rate limiter", () => {
  it("allows a burst up to the limit, then refills over time", () => {
    let t = 0;
    const l = createLimiter(3, 60_000, () => t);
    expect([l("a"), l("a"), l("a")].every((r) => r.ok)).toBe(true);
    const blocked = l("a");
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
    expect(l("b").ok).toBe(true); // other clients unaffected
    t = 20_000; // one token back
    expect(l("a").ok).toBe(true);
    expect(l("a").ok).toBe(false);
  });
});

describe("input validation", () => {
  it("rejects bad coin ids, dates and oversized lists", () => {
    expect(historyQuery.safeParse({ coin: "bitcoin", date: "2025-06-01" }).success).toBe(true);
    expect(historyQuery.safeParse({ coin: "../etc/passwd", date: "2025-06-01" }).success).toBe(false);
    expect(historyQuery.safeParse({ coin: "bitcoin", date: "2999-01-01" }).success).toBe(false);
    expect(historyQuery.safeParse({ coin: "bitcoin", date: "01-06-2025" }).success).toBe(false);
    const s = spotQuery.safeParse({ tickers: "btc, eth,BTC" });
    expect(s.success && s.data.tickers).toEqual(["BTC", "ETH"]);
    expect(spotQuery.safeParse({ tickers: Array.from({ length: 60 }, (_, i) => `T${i}`).join(",") }).success).toBe(false);
    expect(spotQuery.safeParse({ tickers: "<script>" }).success).toBe(false);
    expect(walletQuery.safeParse({ address: "x".repeat(65) }).success).toBe(false);
  });
});
