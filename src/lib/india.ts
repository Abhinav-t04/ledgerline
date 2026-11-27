import Papa from "papaparse";
import { safeCsvCell } from "./csv";
import { rateOn, type RateTable } from "./fx";
import type { Disposal } from "./types";

/**
 * India's VDA regime (Income-tax Act s.115BBH, s.194S), as applied here:
 * - Each transfer is computed on its own: consideration minus cost of acquisition only (no fees, no other deduction).
 * - A loss is reported as nil; it can't be set off against any income, including gains on other VDAs, or carried forward.
 * - Tax at 30% on the total of positive amounts, plus surcharge and cess as applicable (not computed here).
 * - 1% TDS under s.194S on transfers (estimate only; the exchange's deductions in Form 26AS are what count).
 * INR values use the reference rate on the date of acquisition (cost) and of transfer (consideration).
 * Not tax advice.
 */

export const VDA_RATE = 0.3;
export const TDS_RATE = 0.01;

/** Financial year label for a date, e.g. 2026-02-10 → "2025-26" */
export function fyOf(iso: string): string {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

export function fyRange(fy: string): { from: string; to: string } {
  const start = Number(fy.slice(0, 4));
  return { from: `${start}-04-01`, to: `${start + 1}-03-31` };
}

export interface VdaRow {
  asset: string;
  acquiredOn: string;
  transferredOn: string;
  amount: number;
  costInr: number;
  considerationInr: number;
  /** consideration − cost; negative shown as 0 in the schedule */
  incomeInr: number;
  /** The part of a loss that is ignored for tax */
  ignoredLossInr: number;
  /** Rate dates used, for the audit trail */
  rateDates: { acquired: string; transferred: string };
  rateGap: boolean;
}

export interface IndiaReport {
  fy: string;
  rows: VdaRow[];
  considerationInr: number;
  costInr: number;
  taxableInr: number;
  ignoredLossInr: number;
  /** Net economic result (gains − losses), for contrast with the taxable figure */
  netInr: number;
  taxAt30Inr: number;
  tdsEstimateInr: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function indiaReport(disposals: Disposal[], rates: RateTable, fy: string): IndiaReport {
  const { from, to } = fyRange(fy);
  const inYear = disposals.filter((d) => d.disposedAt.slice(0, 10) >= from && d.disposedAt.slice(0, 10) <= to);
  const rows: VdaRow[] = [];
  let tdsBase = 0;
  for (const d of inYear) {
    const sale = rateOn(rates, d.disposedAt);
    tdsBase += d.priceUsd * d.amount * sale.rate;
    for (const m of d.matches) {
      const acq = m.lotTxId === "unmatched" ? sale : rateOn(rates, m.acquiredAt);
      const costInr = r2(m.grossCost * acq.rate);
      const considerationInr = r2(m.grossProceeds * sale.rate);
      const diff = considerationInr - costInr;
      rows.push({
        asset: d.asset,
        acquiredOn: m.acquiredAt.slice(0, 10),
        transferredOn: d.disposedAt.slice(0, 10),
        amount: m.amount,
        costInr,
        considerationInr,
        incomeInr: r2(Math.max(0, diff)),
        ignoredLossInr: r2(Math.min(0, diff)),
        rateDates: { acquired: acq.date, transferred: sale.date },
        rateGap: acq.outside || sale.outside,
      });
    }
  }
  const sum = (f: (r: VdaRow) => number) => r2(rows.reduce((s, r) => s + f(r), 0));
  const taxableInr = sum((r) => r.incomeInr);
  return {
    fy,
    rows,
    considerationInr: sum((r) => r.considerationInr),
    costInr: sum((r) => r.costInr),
    taxableInr,
    ignoredLossInr: sum((r) => r.ignoredLossInr),
    netInr: sum((r) => r.considerationInr - r.costInr),
    taxAt30Inr: r2(taxableInr * VDA_RATE),
    tdsEstimateInr: r2(tdsBase * TDS_RATE),
  };
}

/** Schedule VDA working sheet: one row per transfer (per lot), fields in the ITR's order */
export function scheduleVdaCsv(rows: VdaRow[]): string {
  return Papa.unparse(
    rows.map((r, i) => ({
      "Sl. No.": i + 1,
      "Date of acquisition": r.acquiredOn,
      "Date of transfer": r.transferredOn,
      "Head under which income is taxed": "Capital Gain",
      "Cost of acquisition (INR)": r.costInr.toFixed(2),
      "Consideration received (INR)": r.considerationInr.toFixed(2),
      "Income from transfer of VDA (INR)": r.incomeInr.toFixed(2),
      Asset: safeCsvCell(r.asset),
      Units: r.amount,
    })),
  );
}
