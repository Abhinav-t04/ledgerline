import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { compareMethods, computeLedger } from "../src/lib/fifo";
import type { CostMethod, Tx } from "../src/lib/types";

let n = 0;
const tx = (p: Partial<Tx> & Pick<Tx, "type" | "timestamp" | "amount">): Tx => ({ id: `m${n++}`, asset: "BTC", feeUsd: 0, source: "generic", ...p });

// Three lots at 100, 300, 200; sell 1 unit at 250
const book = () => [
  tx({ type: "buy", timestamp: "2024-01-01T00:00:00Z", amount: 1, priceUsd: 100 }),
  tx({ type: "buy", timestamp: "2024-02-01T00:00:00Z", amount: 1, priceUsd: 300 }),
  tx({ type: "buy", timestamp: "2024-03-01T00:00:00Z", amount: 1, priceUsd: 200 }),
  tx({ type: "sell", timestamp: "2024-04-01T00:00:00Z", amount: 1, priceUsd: 250 }),
];

describe("cost-basis methods", () => {
  it.each<[CostMethod, number, number]>([
    ["fifo", 100, 150],
    ["lifo", 200, 50],
    ["hifo", 300, -50],
    ["avg", 200, 50],
  ])("%s picks the expected cost", (method, cost, gain) => {
    const r = computeLedger(book(), { method });
    expect(r.disposals[0].costBasis).toBe(cost);
    expect(r.disposals[0].gain).toBe(gain);
    expect(r.method).toBe(method);
  });

  it("average cost leaves the remaining units at the same average", () => {
    const r = computeLedger(book(), { method: "avg" });
    expect(r.holdings[0].amount).toBe(2);
    expect(r.holdings[0].avgCost).toBeCloseTo(200);
  });

  it("compares all four methods side by side", () => {
    const c = compareMethods(book());
    expect(c.map((x) => [x.method, x.realized])).toEqual([["fifo", 150], ["lifo", 50], ["hifo", -50], ["avg", 50]]);
    // Remaining basis + realized cost is the same total (600) whatever the method
    for (const x of c) expect(x.remainingBasis + (250 - x.realized)).toBeCloseTo(600);
  });
});

describe("audit trail", () => {
  it("lists every lot a sale used, with its own holding period and gain", () => {
    const r = computeLedger(
      [
        tx({ type: "buy", timestamp: "2023-01-01T00:00:00Z", amount: 1, priceUsd: 100, feeUsd: 2 }),
        tx({ type: "buy", timestamp: "2024-05-01T00:00:00Z", amount: 1, priceUsd: 200 }),
        tx({ type: "sell", timestamp: "2024-06-01T00:00:00Z", amount: 1.5, priceUsd: 300, feeUsd: 3 }),
      ],
      { method: "fifo" },
    );
    const d = r.disposals[0];
    expect(d.matches).toHaveLength(2);
    expect(d.matches.map((m) => [m.amount, m.term])).toEqual([[1, "long"], [0.5, "short"]]);
    expect(d.term).toBe("mixed");
    // Fees kept apart for regimes that don't allow them
    expect(d.matches[0].cost).toBe(102);
    expect(d.matches[0].grossCost).toBe(100);
    expect(d.matches[0].grossProceeds).toBeCloseTo(300);
    expect(d.matches[0].proceeds).toBeCloseTo(298);
    // Slices add up to the sale
    expect(d.matches.reduce((s, m) => s + m.proceeds, 0)).toBeCloseTo(d.proceeds);
    expect(r.longTermGain + r.shortTermGain).toBeCloseTo(r.realizedGain);
  });

  it("records unmatched units as a zero-cost slice", () => {
    const r = computeLedger([tx({ type: "sell", timestamp: "2024-01-01T00:00:00Z", amount: 1, priceUsd: 10 })]);
    expect(r.disposals[0].matches).toEqual([expect.objectContaining({ lotTxId: "unmatched", cost: 0, amount: 1 })]);
  });
});

describe("invariants (property-based)", () => {
  // Random ledgers: buys and sells of two assets, sells never exceed holdings
  const ledger = fc
    .array(
      fc.record({
        buy: fc.boolean(),
        asset: fc.constantFrom("BTC", "ETH"),
        amount: fc.integer({ min: 1, max: 50 }),
        price: fc.integer({ min: 1, max: 5000 }),
        fee: fc.integer({ min: 0, max: 20 }),
      }),
      { minLength: 1, maxLength: 40 },
    )
    .map((steps) => {
      const held: Record<string, number> = { BTC: 0, ETH: 0 };
      const out: Tx[] = [];
      steps.forEach((s, i) => {
        const ts = new Date(Date.UTC(2024, 0, 1 + i)).toISOString();
        if (s.buy || held[s.asset] === 0) {
          out.push({ id: `p${i}`, type: "buy", timestamp: ts, asset: s.asset, amount: s.amount, priceUsd: s.price, feeUsd: s.fee, source: "generic" });
          held[s.asset] += s.amount;
        } else {
          const amt = Math.min(s.amount, held[s.asset]);
          out.push({ id: `p${i}`, type: "sell", timestamp: ts, asset: s.asset, amount: amt, priceUsd: s.price, feeUsd: s.fee, source: "generic" });
          held[s.asset] -= amt;
        }
      });
      return out;
    });

  const methods: CostMethod[] = ["fifo", "lifo", "hifo", "avg"];

  it("every method conserves units and total cost", () => {
    fc.assert(
      fc.property(ledger, (txs) => {
        const bought = txs.filter((t) => t.type === "buy");
        const totalCost = bought.reduce((s, t) => s + t.amount * t.priceUsd! + t.feeUsd, 0);
        for (const method of methods) {
          const r = computeLedger(txs, { method });
          for (const asset of ["BTC", "ETH"]) {
            const net = txs.filter((t) => t.asset === asset).reduce((s, t) => s + (t.type === "buy" ? t.amount : -t.amount), 0);
            const held = r.holdings.find((h) => h.asset === asset)?.amount ?? 0;
            expect(held).toBeCloseTo(net, 6);
          }
          const consumed = r.disposals.reduce((s, d) => s + d.matches.reduce((a, m) => a + m.cost, 0), 0);
          const remaining = r.openLots.reduce((s, l) => s + l.amount * l.costPerUnit, 0);
          expect(consumed + remaining).toBeCloseTo(totalCost, 4);
          expect(r.warnings).toEqual([]);
        }
      }),
      { numRuns: 200 },
    );
  });

  it("gain always equals net proceeds minus matched cost, and slices sum to the sale", () => {
    fc.assert(
      fc.property(ledger, fc.constantFrom(...methods), (txs, method) => {
        for (const d of computeLedger(txs, { method }).disposals) {
          expect(d.matches.reduce((s, m) => s + m.amount, 0)).toBeCloseTo(d.amount, 9);
          expect(d.matches.reduce((s, m) => s + m.gain, 0)).toBeCloseTo(d.gain, 1);
          expect(d.unmatched).toBe(0);
        }
      }),
      { numRuns: 200 },
    );
  });

  it("HIFO never realizes more gain than FIFO or LIFO on a single sale", () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 1, max: 1000 }), { minLength: 1, maxLength: 10 }), fc.integer({ min: 1, max: 1000 }), (prices, sellPrice) => {
        const txs: Tx[] = prices.map((p, i) => ({ id: `h${i}`, type: "buy", timestamp: new Date(Date.UTC(2024, 0, 1 + i)).toISOString(), asset: "BTC", amount: 1, priceUsd: p, feeUsd: 0, source: "generic" }));
        txs.push({ id: "hs", type: "sell", timestamp: "2025-01-01T00:00:00Z", asset: "BTC", amount: Math.ceil(prices.length / 2), priceUsd: sellPrice, feeUsd: 0, source: "generic" });
        const g = (m: CostMethod) => computeLedger(txs, { method: m }).realizedGain;
        expect(g("hifo")).toBeLessThanOrEqual(g("fifo") + 1e-6);
        expect(g("hifo")).toBeLessThanOrEqual(g("lifo") + 1e-6);
      }),
      { numRuns: 200 },
    );
  });
});
