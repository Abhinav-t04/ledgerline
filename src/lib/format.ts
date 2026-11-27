const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const usd0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export const fmtUsd = (n: number | undefined, compact = false) =>
  n == null || !Number.isFinite(n) ? "–" : (compact && Math.abs(n) >= 10_000 ? usd0 : usd).format(n);

/** "+$1,234.00" / "-$5.00" so gains and losses never rely on colour alone */
export const fmtSigned = (n: number | undefined) => (n == null ? "–" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${fmtUsd(Math.abs(n))}`);

export const fmtPct = (n: number | undefined, signed = true) =>
  n == null || !Number.isFinite(n) ? "–" : `${signed && n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(2)}%`;

export const fmtAmt = (n: number) =>
  n === 0 ? "0" : Math.abs(n) >= 1000 ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : Number(n.toPrecision(6)).toString();

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

export const tone = (n: number | undefined) => (n == null || n === 0 ? "neutral" : n > 0 ? "up" : "down");
