import Papa from "papaparse";
import type { Tx, TxSource, TxType } from "./types";

/** Treated as cash (1 USD). Not tracked as assets. */
export const STABLES = new Set(["USD", "USDT", "USDC", "BUSD", "FDUSD", "DAI", "TUSD", "USDP", "PYUSD"]);

export type CsvFormat = "coinbase" | "binance" | "generic";

/** Import limits: keep the browser responsive and refuse absurd files */
export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_ROWS = 50_000;

export interface ParseResult {
  format: CsvFormat | null;
  txs: Tx[];
  skipped: { row: number; reason: string }[];
}

type Row = Record<string, string>;

const norm = (h: string) => h.trim().toLowerCase().replace(/\s+/g, " ");

/** Parse "$1,234.56", "1234.56", "-$3.00" into a number. */
export function num(v: string | undefined): number | undefined {
  if (v == null) return undefined;
  const s = v.replace(/[$,\s]/g, "").replace(/^\((.*)\)$/, "-$1");
  if (s === "") return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

/** Split "0.5BTC" into [0.5, "BTC"]. */
export function amountWithTicker(v: string): [number, string] | undefined {
  const m = v.trim().replace(/,/g, "").match(/^(-?[\d.]+(?:e-?\d+)?)\s*([A-Za-z0-9]+)$/);
  if (!m) return undefined;
  return [Number(m[1]), m[2].toUpperCase()];
}

function toIso(v: string): string | undefined {
  const s = v.trim();
  if (!s) return undefined;
  // "2024-03-01 12:00:00" and "2024-03-01 12:00:00 UTC" -> treat as UTC
  const cleaned = s.replace(" UTC", "").replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}(:\d{2})?)$/, "$1T$2Z");
  const t = Date.parse(cleaned);
  if (Number.isNaN(t)) return undefined;
  return new Date(t).toISOString();
}

let counter = 0;
const makeId = (source: TxSource, row: number, suffix = "") => `${source}-${row}${suffix}-${(counter++).toString(36)}`;

/** Find the header line. Coinbase puts several lines of text above it. */
function locateHeader(text: string): string {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/);
  const idx = lines.findIndex((l) => {
    const low = l.toLowerCase();
    return (
      (low.includes("timestamp") && low.includes("transaction type")) ||
      (low.includes("date(utc)") && low.includes("pair")) ||
      (low.startsWith("date") && low.includes("type") && low.includes("asset"))
    );
  });
  return (idx > 0 ? lines.slice(idx) : lines).join("\n");
}

export function detectFormat(headers: string[]): CsvFormat | null {
  const h = new Set(headers.map(norm));
  if (h.has("timestamp") && h.has("transaction type") && h.has("quantity transacted")) return "coinbase";
  if (h.has("date(utc)") && h.has("pair") && h.has("side") && h.has("executed")) return "binance";
  if (h.has("date") && h.has("type") && h.has("asset") && h.has("amount")) return "generic";
  return null;
}

export function parseCsv(text: string): ParseResult {
  const body = locateHeader(text);
  const parsed = Papa.parse<Row>(body, { header: true, skipEmptyLines: true, transformHeader: norm });
  if (parsed.data.length > MAX_ROWS) parsed.data.length = MAX_ROWS;
  const headers = parsed.meta.fields ?? [];
  const format = detectFormat(headers);
  const out: ParseResult = { format, txs: [], skipped: [] };
  if (!format) return out;
  const mapper = { coinbase: mapCoinbase, binance: mapBinance, generic: mapGeneric }[format];
  parsed.data.forEach((row, i) => {
    const r = mapper(row, i + 2); // +2: header is line 1, 1-based
    if ("reason" in r) out.skipped.push({ row: i + 2, reason: r.reason });
    else out.txs.push(...r.txs);
  });
  return out;
}

type MapOut = { txs: Tx[] } | { reason: string };

// ---------- Coinbase ----------
const COINBASE_TYPES: Record<string, TxType> = {
  buy: "buy",
  "advanced trade buy": "buy",
  sell: "sell",
  "advanced trade sell": "sell",
  receive: "transfer_in",
  send: "transfer_out",
  "staking income": "income",
  "rewards income": "income",
  "learning reward": "income",
  "coinbase earn": "income",
  "inflation reward": "income",
};

function mapCoinbase(r: Row, row: number): MapOut {
  const timestamp = toIso(r["timestamp"] ?? "");
  const kind = norm(r["transaction type"] ?? "");
  const asset = (r["asset"] ?? "").trim().toUpperCase();
  const amount = Math.abs(num(r["quantity transacted"]) ?? NaN);
  const price = num(r["price at transaction"] ?? r["spot price at transaction"]);
  const fee = Math.abs(num(r["fees and/or spread"]) ?? 0);
  const note = r["notes"]?.trim() || undefined;
  if (!timestamp) return { reason: "bad timestamp" };
  if (!asset || !(amount > 0)) return { reason: "missing asset or amount" };
  if (STABLES.has(asset)) return { reason: `${asset} treated as cash` };

  if (kind === "convert") {
    // Notes look like: "Converted 0.5 ETH to 1,000.12 USDC"
    const m = note?.replace(/,/g, "").match(/converted\s+([\d.]+)\s+(\w+)\s+to\s+([\d.]+)\s+(\w+)/i);
    if (!m || price == null) return { reason: "convert row without parsable notes" };
    const toAmt = Number(m[3]);
    const toAsset = m[4].toUpperCase();
    const gross = price * amount;
    const txs: Tx[] = [
      { id: makeId("coinbase", row, "a"), timestamp, type: "sell", asset, amount, priceUsd: price, feeUsd: fee, source: "coinbase", note },
    ];
    if (!STABLES.has(toAsset) && toAmt > 0) {
      txs.push({ id: makeId("coinbase", row, "b"), timestamp, type: "buy", asset: toAsset, amount: toAmt, priceUsd: (gross - fee) / toAmt, feeUsd: 0, source: "coinbase", note });
    }
    return { txs };
  }

  const type = COINBASE_TYPES[kind];
  if (!type) return { reason: `unsupported type "${r["transaction type"]}"` };
  return { txs: [{ id: makeId("coinbase", row), timestamp, type, asset, amount, priceUsd: price, feeUsd: fee, source: "coinbase", note }] };
}

// ---------- Binance (Spot trade history) ----------
function mapBinance(r: Row, row: number): MapOut {
  const timestamp = toIso(r["date(utc)"] ?? "");
  const side = (r["side"] ?? "").trim().toUpperCase();
  const exec = amountWithTicker(r["executed"] ?? "");
  const total = amountWithTicker(r["amount"] ?? "");
  const fee = amountWithTicker(r["fee"] ?? "");
  const price = num(r["price"]);
  if (!timestamp) return { reason: "bad timestamp" };
  if (!exec || !total || price == null) return { reason: "missing executed/amount/price" };
  if (side !== "BUY" && side !== "SELL") return { reason: `unknown side "${side}"` };
  const [baseAmt, base] = exec;
  const [quoteAmt, quote] = total;

  let feeUsd = 0;
  let note: string | undefined;
  const quoteIsUsd = STABLES.has(quote);
  if (fee) {
    const [fAmt, fAsset] = fee;
    if (STABLES.has(fAsset)) feeUsd = fAmt;
    else if (fAsset === base && quoteIsUsd) feeUsd = fAmt * price;
    else note = `fee ${fAmt} ${fAsset} not converted to USD`;
  }

  if (quoteIsUsd) {
    return { txs: [{ id: makeId("binance", row), timestamp, type: side === "BUY" ? "buy" : "sell", asset: base, amount: baseAmt, priceUsd: price, feeUsd, source: "binance", note }] };
  }
  // Crypto-to-crypto: one disposal and one acquisition. USD price unknown from this file.
  const n = `crypto pair ${base}/${quote}: USD price needed`;
  const sellLeg = side === "BUY" ? { asset: quote, amount: quoteAmt } : { asset: base, amount: baseAmt };
  const buyLeg = side === "BUY" ? { asset: base, amount: baseAmt } : { asset: quote, amount: quoteAmt };
  return {
    txs: [
      { id: makeId("binance", row, "a"), timestamp, type: "sell", ...sellLeg, feeUsd: 0, source: "binance", note: n },
      { id: makeId("binance", row, "b"), timestamp, type: "buy", ...buyLeg, feeUsd: 0, source: "binance", note: n },
    ],
  };
}

// ---------- Custom column mapping (any CSV) ----------
export interface ColumnMapping {
  date: string;
  asset: string;
  amount: string;
  price?: string;
  fee?: string;
  note?: string;
  /** Either a column holding the type, or one fixed type for every row */
  typeColumn?: string;
  fixedType?: TxType;
  /** How the type column's values map to ledger types, e.g. { BUY: "buy", Sell: "sell" } (case-insensitive) */
  typeValues?: Record<string, TxType>;
}

/** Parse any CSV into headers + rows, for the mapping screen. */
export function readTable(text: string, maxRows = MAX_ROWS): { headers: string[]; rows: Row[]; truncated: boolean } {
  const parsed = Papa.parse<Row>(text.replace(/^\uFEFF/, ""), { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim() });
  const rows = parsed.data.slice(0, maxRows);
  return { headers: (parsed.meta.fields ?? []).filter(Boolean), rows, truncated: parsed.data.length > maxRows };
}

const TYPE_WORDS: Record<string, TxType> = {
  buy: "buy", bought: "buy", purchase: "buy", deposit: "transfer_in", receive: "transfer_in", received: "transfer_in", "transfer in": "transfer_in",
  sell: "sell", sold: "sell", withdraw: "transfer_out", withdrawal: "transfer_out", send: "transfer_out", sent: "transfer_out", "transfer out": "transfer_out",
  reward: "income", staking: "income", interest: "income", airdrop: "income", income: "income",
};

/** Best guess at a mapping from header names; the user confirms it on screen. */
export function guessMapping(headers: string[]): Partial<ColumnMapping> {
  const find = (...words: string[]) => headers.find((h) => words.some((w) => h.toLowerCase().includes(w)));
  return {
    date: find("date", "time", "when", "day"),
    asset: find("asset", "coin", "currency", "symbol", "token", "pair", "market", "instrument"),
    amount: find("amount", "quantity", "qty", "units", "volume", "vol", "size", "filled"),
    price: find("price", "rate"),
    fee: find("fee", "commission"),
    typeColumn: find("type", "side", "action", "direction"),
    note: find("note", "memo", "description"),
  };
}

/** Guess type values from the column's distinct values */
export function guessTypeValues(values: string[]): Record<string, TxType> {
  const out: Record<string, TxType> = {};
  for (const v of values) {
    const k = v.trim().toLowerCase();
    const hit = Object.keys(TYPE_WORDS).find((w) => k === w || k.includes(w));
    if (hit) out[v] = TYPE_WORDS[hit];
  }
  return out;
}

export function mapCustom(rows: Row[], m: ColumnMapping): ParseResult {
  const out: ParseResult = { format: "generic", txs: [], skipped: [] };
  const typeLookup = new Map(Object.entries(m.typeValues ?? {}).map(([k, v]) => [k.trim().toLowerCase(), v]));
  rows.forEach((r, i) => {
    const row = i + 2;
    const timestamp = toIso(r[m.date] ?? "");
    const asset = (r[m.asset] ?? "").trim().toUpperCase();
    const amount = Math.abs(num(r[m.amount]) ?? NaN);
    const type = m.fixedType ?? (m.typeColumn ? typeLookup.get((r[m.typeColumn] ?? "").trim().toLowerCase()) : undefined);
    if (!timestamp) return out.skipped.push({ row, reason: "bad date" });
    if (!type) return out.skipped.push({ row, reason: `unmapped type "${m.typeColumn ? r[m.typeColumn] : ""}"` });
    if (!/^[A-Z0-9]{1,15}$/.test(asset) || !(amount > 0)) return out.skipped.push({ row, reason: "missing asset or amount" });
    if (STABLES.has(asset)) return out.skipped.push({ row, reason: `${asset} treated as cash` });
    out.txs.push({
      id: makeId("generic", row, "m"),
      timestamp,
      type,
      asset,
      amount,
      priceUsd: m.price ? num(r[m.price]) : undefined,
      feeUsd: m.fee ? Math.abs(num(r[m.fee]) ?? 0) : 0,
      source: "generic",
      note: m.note ? r[m.note]?.trim().slice(0, 200) || undefined : undefined,
    });
  });
  return out;
}

// ---------- Ledgerline generic template ----------
const GENERIC_TYPES = new Set<TxType>(["buy", "sell", "income", "transfer_in", "transfer_out"]);

function mapGeneric(r: Row, row: number): MapOut {
  const timestamp = toIso(r["date"] ?? "");
  const type = (r["type"] ?? "").trim().toLowerCase() as TxType;
  const asset = (r["asset"] ?? "").trim().toUpperCase();
  const amount = num(r["amount"]);
  if (!timestamp) return { reason: "bad date" };
  if (!GENERIC_TYPES.has(type)) return { reason: `unknown type "${r["type"]}"` };
  if (!asset || !(amount && amount > 0)) return { reason: "missing asset or amount" };
  return {
    txs: [
      {
        id: makeId("generic", row),
        timestamp,
        type,
        asset,
        amount,
        priceUsd: num(r["price_usd"]),
        feeUsd: Math.abs(num(r["fee_usd"]) ?? 0),
        source: "generic",
        note: r["note"]?.trim() || undefined,
      },
    ],
  };
}

/**
 * Spreadsheet formula-injection guard (CWE-1236): text that starts with = + - @ tab or CR
 * is prefixed with a quote so Excel/Sheets show it as text. Plain numbers are left alone.
 */
export function safeCsvCell(v: string | number | undefined | null): string | number {
  if (v == null) return "";
  if (typeof v === "number") return v;
  if (/^[-+]?\d+(\.\d+)?(e[-+]?\d+)?$/i.test(v.trim())) return v;
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

export const GENERIC_TEMPLATE = "date,type,asset,amount,price_usd,fee_usd,note\n2025-01-15,buy,BTC,0.1,42000,5,first buy\n";

/** Build a tax report CSV (one row per disposal). */
export function disposalsToCsv(rows: { asset: string; disposedAt: string; amount: number; proceeds: number; costBasis: number; gain: number; holdingDays: number; term: string }[]): string {
  return Papa.unparse(
    rows.map((d) => ({
      date: d.disposedAt.slice(0, 10),
      asset: safeCsvCell(d.asset),
      amount: d.amount,
      proceeds_usd: d.proceeds.toFixed(2),
      cost_basis_usd: d.costBasis.toFixed(2),
      gain_usd: d.gain.toFixed(2),
      holding_days: d.holdingDays,
      term: d.term,
    })),
  );
}

/** Holdings snapshot for other tools (e.g. the Heirloom estate kit). */
export function holdingsToCsv(rows: { asset: string; amount: number; costBasis: number; price?: number; value?: number }[]): string {
  return Papa.unparse(
    rows.map((h) => ({
      asset: safeCsvCell(h.asset),
      amount: h.amount,
      cost_basis_usd: h.costBasis.toFixed(2),
      price_usd: h.price != null ? h.price.toFixed(2) : "",
      value_usd: h.value != null ? h.value.toFixed(2) : "",
    })),
  );
}
