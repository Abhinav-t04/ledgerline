import { describe, expect, it } from "vitest";
import { backtest, buyDays, maxDrawdown, slicePrices, twrReturns, type PricePoint } from "../src/lib/backtest";
import sample from "../src/data/sample-prices.json";

describe("backtest", () => {
  const prices: PricePoint[] = [
    ["2024-01-01", 100],
    ["2024-01-02", 50],
    ["2024-01-03", 100],
  ];
  it("DCA beats lump sum when price dips mid-period", () => {
    const r = backtest(prices, 300, "daily");
    // lump: 3 units -> 300. DCA: 1 + 2 + 1 = 4 units -> 400
    expect(r.lump.finalValue).toBe(300);
    expect(r.dca.finalValue).toBe(400);
    expect(r.winner).toBe("dca");
    expect(r.lump.maxDrawdownPct).toBe(50);
    expect(r.buys).toBe(3);
    expect(r.lump.worstUnderwaterPct).toBe(50); // 300 in, worth 150 on day 2
    expect(r.dca.worstUnderwaterPct).toBe(25); // 200 in, 3 units x 50 = 150 on day 2
  });
  it("applies buy fees", () => {
    const r = backtest(prices, 300, "daily", 1);
    expect(r.lump.finalValue).toBe(297);
  });
  it("picks one buy per month or week", () => {
    const dates = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10));
    expect(buyDays(dates, "monthly").size).toBe(2);
    expect(buyDays(dates, "weekly").size).toBe(9);
  });
  it("computes drawdown from the running peak", () => {
    expect(maxDrawdown([100, 120, 60, 130, 117])).toBe(50);
  });
  it("runs on the bundled CoinGecko snapshot", () => {
    const btc = sample.coins.bitcoin as PricePoint[];
    expect(btc.length).toBeGreaterThan(300);
    const r = backtest(slicePrices(btc, btc[0][0], btc.at(-1)![0]), 1000, "weekly");
    expect(r.dca.invested).toBeCloseTo(1000, 0);
    expect(Number.isFinite(r.dca.cagrPct)).toBe(true);
  });
  it("removes deposits from returns so DCA cash-ins are not counted as growth", () => {
    // Value goes 100 -> 210 only because 100 was deposited and price rose 10%
    expect(twrReturns([100, 210], [0, 100])[0]).toBeCloseTo(0.1);
    const r = backtest(prices, 300, "daily");
    expect(r.dca.maxDrawdownPct).toBe(50); // same market drop, not hidden by deposits
    expect(r.dca.volatilityPct).toBeGreaterThan(0);
  });
  it("shows DCA sitting less underwater when price falls after the start", () => {
    const falling: PricePoint[] = [["2024-01-01", 100], ["2024-01-02", 80], ["2024-01-03", 60], ["2024-01-04", 60]];
    const r = backtest(falling, 400, "daily");
    expect(r.lump.worstUnderwaterPct).toBe(40);
    expect(r.dca.worstUnderwaterPct).toBeLessThan(r.lump.worstUnderwaterPct);
  });
  it("rejects bad input", () => {
    expect(() => backtest([["2024-01-01", 1]], 100, "daily")).toThrow();
    expect(() => backtest(prices, 0, "daily")).toThrow();
  });
});
