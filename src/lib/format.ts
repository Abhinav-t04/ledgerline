import type { Currency } from "./fx";

const fmts: Record<string, Intl.NumberFormat> = {};
const nf = (currency: Currency, digits: number) =>
  (fmts[`${currency}${digits}`] ??= new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency, maximumFractionDigits: digits, minimumFractionDigits: digits }));

export const fmtMoney = (n: number | undefined, currency: Currency = "USD", compact = false) =>
  n == null || !Number.isFinite(n) ? "–" : nf(currency, compact && Math.abs(n) >= 10_000 ? 0 : 2).format(n);

/** Back-compatible USD helper */
export const fmtUsd = (n: number | undefined, compact = false) => fmtMoney(n, "USD", compact);

/** "+$1,234.00" / "−$5.00" so gains and losses never rely on colour alone */
export const fmtSignedMoney = (n: number | undefined, currency: Currency = "USD") =>
  n == null || !Number.isFinite(n) ? "–" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${fmtMoney(Math.abs(n), currency)}`;
export const fmtSigned = (n: number | undefined) => fmtSignedMoney(n, "USD");

export const fmtPct = (n: number | undefined, signed = true) =>
  n == null || !Number.isFinite(n) ? "–" : `${signed && n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(2)}%`;

export const fmtAmt = (n: number) =>
  n === 0 ? "0" : Math.abs(n) >= 1000 ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : Number(n.toPrecision(6)).toString();

export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

export const tone = (n: number | undefined) => (n == null || Math.abs(n) < 0.005 ? "neutral" : n > 0 ? "up" : "down");
