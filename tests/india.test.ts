import { describe, expect, it } from "vitest";
import { safeCsvCell } from "../src/lib/csv";
import { computeLedger } from "../src/lib/fifo";
import { FX_SNAPSHOT, mergeRates, rateOn, type RateTable } from "../src/lib/fx";
import { fyOf, fyRange, indiaReport, scheduleVdaCsv } from "../src/lib/india";
import type { Tx } from "../src/lib/types";

const rates: RateTable = [
  ["2025-05-01", 80],
  ["2025-06-02", 82], // Monday
  ["2025-09-01", 85],
];

let n = 0;
const tx = (p: Partial<Tx> & Pick<Tx, "type" | "timestamp" | "amount">): Tx => ({ id: `i${n++}`, asset: "BTC", feeUsd: 0, source: "generic", ...p });

describe("fx", () => {
  it("uses the day's rate, or the last one before it", () => {
    expect(rateOn(rates, "2025-06-02T10:00:00Z")).toMatchObject({ rate: 82, exact: true });
    expect(rateOn(rates, "2025-06-01")).toMatchObject({ rate: 80, exact: false }); // Sunday → previous
    expect(rateOn(rates, "2025-12-31")).toMatchObject({ rate: 85, outside: true }); // far past last rate
    expect(rateOn(rates, "2024-01-01")).toMatchObject({ rate: 80, outside: true });
  });
  it("bundled snapshot is real, sorted ECB data", () => {
    expect(FX_SNAPSHOT.rates.length).toBeGreaterThan(200);
    expect(mergeRates(FX_SNAPSHOT.rates)).toEqual(FX_SNAPSHOT.rates);
    expect(FX_SNAPSHOT.rates.every(([, r]) => r > 50 && r < 150)).toBe(true);
  });
});

describe("financial year", () => {
  it("runs April to March", () => {
    expect(fyOf("2026-03-31")).toBe("2025-26");
    expect(fyOf("2026-04-01")).toBe("2026-27");
    expect(fyRange("2025-26")).toEqual({ from: "2025-04-01", to: "2026-03-31" });
  });
});

describe("India VDA report", () => {
  const txs = [
    tx({ type: "buy", asset: "BTC", timestamp: "2025-05-01T00:00:00Z", amount: 1, priceUsd: 1000, feeUsd: 10 }),
    tx({ type: "buy", asset: "ETH", timestamp: "2025-05-01T00:00:00Z", amount: 1, priceUsd: 500 }),
    tx({ type: "sell", asset: "BTC", timestamp: "2025-09-01T00:00:00Z", amount: 1, priceUsd: 1200, feeUsd: 12 }),
    tx({ type: "sell", asset: "ETH", timestamp: "2025-09-01T00:00:00Z", amount: 1, priceUsd: 400 }),
  ];
  const r = indiaReport(computeLedger(txs).disposals, rates, "2025-26");

  it("ignores fees: only cost of acquisition is deducted", () => {
    const btc = r.rows.find((x) => x.asset === "BTC")!;
    expect(btc.costInr).toBe(80_000); // 1000 × 80, fee not added
    expect(btc.considerationInr).toBe(102_000); // 1200 × 85, fee not subtracted
    expect(btc.incomeInr).toBe(22_000);
  });

  it("does not let the ETH loss reduce the BTC gain", () => {
    const eth = r.rows.find((x) => x.asset === "ETH")!;
    expect(eth.incomeInr).toBe(0); // 34,000 − 40,000 → reported as nil
    expect(eth.ignoredLossInr).toBe(-6_000);
    expect(r.taxableInr).toBe(22_000);
    expect(r.netInr).toBe(16_000);
    expect(r.taxAt30Inr).toBe(6_600);
  });

  it("estimates 1% TDS on gross sale value", () => {
    expect(r.tdsEstimateInr).toBeCloseTo((1200 + 400) * 85 * 0.01);
  });

  it("only includes the chosen financial year", () => {
    expect(indiaReport(computeLedger(txs).disposals, rates, "2024-25").rows).toEqual([]);
  });

  it("writes the Schedule VDA working sheet in the ITR's field order", () => {
    const lines = scheduleVdaCsv(r.rows).split(/\r?\n/);
    expect(lines[0]).toBe(
      "Sl. No.,Date of acquisition,Date of transfer,Head under which income is taxed,Cost of acquisition (INR),Consideration received (INR),Income from transfer of VDA (INR),Asset,Units",
    );
    expect(lines[1]).toBe("1,2025-05-01,2025-09-01,Capital Gain,80000.00,102000.00,22000.00,BTC,1");
    expect(lines[2]).toContain(",0.00,ETH,1");
  });
});

describe("CSV formula-injection guard", () => {
  it("neutralises formulas but keeps numbers", () => {
    expect(safeCsvCell("=HYPERLINK(\"http://x\")")).toBe("'=HYPERLINK(\"http://x\")");
    expect(safeCsvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(safeCsvCell("+cmd")).toBe("'+cmd");
    expect(safeCsvCell("-83.92")).toBe("-83.92");
    expect(safeCsvCell("BTC")).toBe("BTC");
    expect(safeCsvCell(-5)).toBe(-5);
  });
});
