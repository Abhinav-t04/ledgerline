import { describe, expect, it } from "vitest";
import { computeFifo, unrealized } from "../src/lib/fifo";
import type { Tx } from "../src/lib/types";

let n = 0;
const tx = (p: Partial<Tx> & Pick<Tx, "type" | "timestamp" | "amount">): Tx => ({
  id: `t${n++}`, asset: "BTC", feeUsd: 0, source: "generic", ...p,
});

describe("computeFifo", () => {
  it("consumes oldest lots first, puts fees into basis and proceeds", () => {
    const r = computeFifo([
      tx({ type: "buy", timestamp: "2024-01-01T00:00:00Z", amount: 1, priceUsd: 10_000, feeUsd: 10 }),
      tx({ type: "buy", timestamp: "2024-02-01T00:00:00Z", amount: 1, priceUsd: 20_000 }),
      tx({ type: "sell", timestamp: "2024-03-01T00:00:00Z", amount: 1.5, priceUsd: 30_000, feeUsd: 15 }),
    ]);
    expect(r.disposals).toHaveLength(1);
    const d = r.disposals[0];
    expect(d.proceeds).toBe(44_985);
    expect(d.costBasis).toBe(20_010);
    expect(d.gain).toBe(24_975);
    expect(d.term).toBe("short");
    expect(r.holdings).toEqual([{ asset: "BTC", amount: 0.5, costBasis: 10_000, avgCost: 20_000 }]);
    expect(r.feesPaid).toBe(25);
    expect(r.warnings).toEqual([]);
  });

  it("sorts unsorted input by time before matching", () => {
    const r = computeFifo([
      tx({ type: "sell", timestamp: "2024-03-01T00:00:00Z", amount: 1, priceUsd: 50 }),
      tx({ type: "buy", timestamp: "2024-02-01T00:00:00Z", amount: 1, priceUsd: 20 }),
      tx({ type: "buy", timestamp: "2024-01-01T00:00:00Z", amount: 1, priceUsd: 10 }),
    ]);
    expect(r.disposals[0].costBasis).toBe(10);
    expect(r.holdings[0].costBasis).toBe(20);
  });

  it("marks gains held over 365 days as long term", () => {
    const r = computeFifo([
      tx({ type: "buy", timestamp: "2023-01-01T00:00:00Z", amount: 1, priceUsd: 100 }),
      tx({ type: "sell", timestamp: "2024-06-01T00:00:00Z", amount: 1, priceUsd: 150 }),
    ]);
    expect(r.disposals[0].term).toBe("long");
    expect(r.longTermGain).toBe(50);
    expect(r.shortTermGain).toBe(0);
  });

  it("warns and uses zero basis when selling more than held", () => {
    const r = computeFifo([
      tx({ type: "buy", timestamp: "2024-01-01T00:00:00Z", amount: 1, priceUsd: 100 }),
      tx({ type: "sell", timestamp: "2024-01-02T00:00:00Z", amount: 2, priceUsd: 100 }),
    ]);
    expect(r.disposals[0].unmatched).toBeCloseTo(1);
    expect(r.disposals[0].gain).toBe(100);
    expect(r.warnings[0]).toMatch(/exceeds holdings/);
  });

  it("keeps basis and holding period across own-wallet transfers", () => {
    const r = computeFifo([
      tx({ type: "buy", timestamp: "2023-01-01T00:00:00Z", amount: 2, priceUsd: 100 }),
      tx({ type: "transfer_out", timestamp: "2023-06-01T00:00:00Z", amount: 2 }),
      tx({ type: "transfer_in", timestamp: "2023-06-01T01:00:00Z", amount: 2 }),
      tx({ type: "sell", timestamp: "2024-03-01T00:00:00Z", amount: 1, priceUsd: 300 }),
    ]);
    expect(r.disposals[0].costBasis).toBe(100);
    expect(r.disposals[0].term).toBe("long");
    expect(r.disposals).toHaveLength(1); // transfers are not disposals
    expect(r.warnings).toEqual([]);
  });

  it("counts income at market value and uses it as basis", () => {
    const r = computeFifo([
      tx({ type: "income", asset: "ETH", timestamp: "2024-01-01T00:00:00Z", amount: 0.5, priceUsd: 2_000 }),
      tx({ type: "sell", asset: "ETH", timestamp: "2024-02-01T00:00:00Z", amount: 0.5, priceUsd: 2_400 }),
    ]);
    expect(r.income).toBe(1_000);
    expect(r.realizedGain).toBe(200);
  });

  it("builds a cumulative realized series", () => {
    const r = computeFifo([
      tx({ type: "buy", timestamp: "2024-01-01T00:00:00Z", amount: 2, priceUsd: 100 }),
      tx({ type: "sell", timestamp: "2024-02-01T00:00:00Z", amount: 1, priceUsd: 150 }),
      tx({ type: "sell", timestamp: "2024-03-01T00:00:00Z", amount: 1, priceUsd: 80 }),
    ]);
    expect(r.realizedSeries).toEqual([
      { date: "2024-02-01", cumulative: 50 },
      { date: "2024-03-01", cumulative: 30 },
    ]);
  });

  it("merges same-day sales into one series point", () => {
    const r = computeFifo([
      tx({ type: "buy", timestamp: "2024-01-01T00:00:00Z", amount: 2, priceUsd: 100 }),
      tx({ type: "sell", timestamp: "2024-02-01T09:00:00Z", amount: 1, priceUsd: 150 }),
      tx({ type: "sell", timestamp: "2024-02-01T15:00:00Z", amount: 1, priceUsd: 120 }),
    ]);
    expect(r.realizedSeries).toEqual([{ date: "2024-02-01", cumulative: 70 }]);
  });

  it("applies a transfer out before a transfer in at the same instant", () => {
    const r = computeFifo([
      tx({ type: "buy", timestamp: "2024-01-01T00:00:00Z", amount: 1, priceUsd: 100 }),
      tx({ type: "transfer_in", timestamp: "2024-02-01T00:00:00Z", amount: 1 }),
      tx({ type: "transfer_out", timestamp: "2024-02-01T00:00:00Z", amount: 1 }),
    ]);
    expect(r.warnings).toEqual([]);
    expect(r.holdings[0].costBasis).toBe(100);
  });

  it("tracks assets independently", () => {
    const r = computeFifo([
      tx({ type: "buy", asset: "BTC", timestamp: "2024-01-01T00:00:00Z", amount: 1, priceUsd: 100 }),
      tx({ type: "buy", asset: "ETH", timestamp: "2024-01-01T00:00:00Z", amount: 1, priceUsd: 10 }),
      tx({ type: "sell", asset: "ETH", timestamp: "2024-01-05T00:00:00Z", amount: 1, priceUsd: 12 }),
    ]);
    expect(r.realizedGain).toBe(2);
    expect(r.holdings.map((h) => h.asset)).toEqual(["BTC"]);
  });
});

describe("unrealized", () => {
  it("values holdings at current price and skips unknown prices", () => {
    const u = unrealized(
      [
        { asset: "BTC", amount: 0.5, costBasis: 10_000, avgCost: 20_000 },
        { asset: "XYZ", amount: 3, costBasis: 30, avgCost: 10 },
      ],
      { BTC: 60_000 },
    );
    expect(u.value).toBe(30_000);
    expect(u.pnl).toBe(20_000);
    expect(u.rows[1].value).toBeUndefined();
  });
});
