"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/Toaster";
import { Asset, PageHead, Panel, TypeBadge } from "@/components/ui";
import {
  GENERIC_TEMPLATE, guessMapping, guessTypeValues, mapCustom, MAX_BYTES, parseCsv, readTable,
  type ColumnMapping, type ParseResult,
} from "@/lib/csv";
import { fmtAmt, fmtDate, fmtUsd } from "@/lib/format";
import { useLedger } from "@/lib/store";
import type { TxType } from "@/lib/types";

const FORMAT_NAME = { coinbase: "Coinbase transaction report", binance: "Binance spot trade history", generic: "Ledgerline template" };
const TYPES: TxType[] = ["buy", "sell", "income", "transfer_in", "transfer_out"];
const TYPE_LABEL: Record<TxType, string> = { buy: "Buy", sell: "Sell", income: "Income", transfer_in: "Transfer in", transfer_out: "Transfer out" };

type Table = ReturnType<typeof readTable>;

export default function ImportPage() {
  const { add, snapshot, restore } = useLedger();
  const toast = useToast();
  const commit = (r: ParseResult) => {
    const before = snapshot();
    const n = add(r.txs, { label: file, source: r.txs[0]?.source ?? "generic" });
    setDone(n);
    toast(n ? { tone: "ok", text: `Imported ${n} transaction${n === 1 ? "" : "s"} from ${file}`, action: { label: "Undo", run: () => (restore(before), setDone(null)) } } : { tone: "info", text: "Nothing new: every row was already in the ledger" });
  };
  const [over, setOver] = useState(false);
  const [file, setFile] = useState("");
  const [result, setResult] = useState<ParseResult | null>(null);
  const [mapped, setMapped] = useState(false);
  const [table, setTable] = useState<Table | null>(null);
  const [map, setMap] = useState<Partial<ColumnMapping>>({});
  const [error, setError] = useState("");
  const [done, setDone] = useState<number | null>(null);

  const read = async (f: File) => {
    setError("");
    setDone(null);
    setTable(null);
    setResult(null);
    setMapped(false);
    if (f.size > MAX_BYTES) return setError("File is over 10 MB. Split it by year and import each part.");
    if (!/\.(csv|txt)$/i.test(f.name) && f.type && !/csv|text\/plain/.test(f.type)) return setError("That doesn't look like a CSV file.");
    const text = await f.text();
    setFile(f.name);
    const r = parseCsv(text);
    if (r.format) return setResult(r);
    // Unknown layout: offer the column mapper
    const t = readTable(text);
    if (!t.headers.length || !t.rows.length) return setError("Couldn't find a header row and data in this file.");
    setTable(t);
    const g = guessMapping(t.headers);
    const typeValues = g.typeColumn ? guessTypeValues([...new Set(t.rows.map((row) => row[g.typeColumn!] ?? ""))].filter(Boolean)) : {};
    setMap({ ...g, typeValues, fixedType: g.typeColumn ? undefined : "buy" });
  };

  const distinctTypes = useMemo(() => (table && map.typeColumn ? [...new Set(table.rows.map((r) => (r[map.typeColumn!] ?? "").trim()))].filter(Boolean).slice(0, 20) : []), [table, map.typeColumn]);
  const mappingReady = !!(map.date && map.asset && map.amount && (map.fixedType || map.typeColumn));
  const applyMapping = () => {
    if (!table || !mappingReady) return;
    setResult(mapCustom(table.rows, map as ColumnMapping));
    setMapped(true);
  };

  const template = () => {
    const url = URL.createObjectURL(new Blob([GENERIC_TEMPLATE], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "ledgerline-template.csv" }).click();
    URL.revokeObjectURL(url);
  };

  const columnSelect = (key: keyof ColumnMapping, label: string, optional = false) => (
    <label className="field">
      <span className="label">{label}{optional ? " (optional)" : ""}</span>
      <select className="select" value={(map[key] as string) ?? ""} onChange={(e) => setMap((m) => ({ ...m, [key]: e.target.value || undefined }))}>
        <option value="">{optional ? "Not in file" : "Choose a column"}</option>
        {table?.headers.map((h) => <option key={h} value={h}>{h}</option>)}
      </select>
    </label>
  );

  return (
    <div className="stack-lg">
      <PageHead
        title="Import"
        sub="Files are read in your browser. Nothing is uploaded. Each import can be undone from the Ledger page."
        actions={<button className="btn btn-ghost" data-tour="template" onClick={template}><Icon name="file" size={16} /> Template</button>}
      />

      <label
        className="drop rise"
        data-over={over}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) read(f); }}
      >
        <span className="drop-icon kern-cut"><Icon name="upload" size={22} /></span>
        <strong>Drop a CSV here, or click to choose</strong>
        <span className="small muted">Coinbase and Binance are recognised automatically. Any other CSV: you map the columns.</span>
        <input type="file" accept=".csv,text/csv,text/plain" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) read(f); e.target.value = ""; }} />
      </label>

      {error && <div className="notice notice-danger" role="alert"><Icon name="close" size={16} />{error}</div>}

      {table && !mapped && (
        <Panel tour="mapping" title={<span style={{ display: "inline-flex", gap: 12, alignItems: "center" }}>{file} <span className="badge badge-warn">Unknown layout</span></span>}>
          <div className="stack">
            <p className="small muted">Tell Ledgerline which column is which. Guesses are filled in; check them against the preview below.{table.truncated ? " Only the first 50,000 rows will be read." : ""}</p>
            <div className="mapper">
              {columnSelect("date", "Date")}
              {columnSelect("asset", "Coin")}
              {columnSelect("amount", "Amount")}
              {columnSelect("price", "Price in USD", true)}
              {columnSelect("fee", "Fee in USD", true)}
              {columnSelect("note", "Note", true)}
            </div>
            <div className="mapper">
              <label className="field">
                <span className="label">Type comes from</span>
                <select className="select" value={map.typeColumn ?? ""} onChange={(e) => setMap((m) => ({ ...m, typeColumn: e.target.value || undefined, fixedType: e.target.value ? undefined : m.fixedType ?? "buy" }))}>
                  <option value="">Same for every row</option>
                  {table.headers.map((h) => <option key={h} value={h}>Column: {h}</option>)}
                </select>
              </label>
              {!map.typeColumn && (
                <label className="field">
                  <span className="label">Every row is a</span>
                  <select className="select" value={map.fixedType ?? "buy"} onChange={(e) => setMap((m) => ({ ...m, fixedType: e.target.value as TxType }))}>
                    {TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
                  </select>
                </label>
              )}
            </div>
            {map.typeColumn && distinctTypes.length > 0 && (
              <div className="stack" style={{ gap: 8 }}>
                <span className="label">What each value means</span>
                <div className="mapper">
                  {distinctTypes.map((v) => (
                    <label key={v} className="field">
                      <span className="small mono">{v}</span>
                      <select className="select" value={map.typeValues?.[v] ?? ""} onChange={(e) => setMap((m) => ({ ...m, typeValues: { ...m.typeValues, [v]: (e.target.value || undefined) as TxType } }))}>
                        <option value="">Skip these rows</option>
                        {TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
                      </select>
                    </label>
                  ))}
                </div>
              </div>
            )}
            <div className="table-wrap" style={{ border: "1px solid var(--line)" }}>
              <table>
                <thead><tr>{table.headers.slice(0, 8).map((h) => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>
                  {table.rows.slice(0, 4).map((r, i) => <tr key={i}>{table.headers.slice(0, 8).map((h) => <td key={h} className="small">{(r[h] ?? "").slice(0, 40)}</td>)}</tr>)}
                </tbody>
              </table>
            </div>
            <div>
              <button className="btn btn-primary kern-cut" disabled={!mappingReady} onClick={applyMapping}>
                <Icon name="check" size={16} /> Preview {table.rows.length} rows
              </button>
            </div>
          </div>
        </Panel>
      )}

      {result && (
        <Panel
          tour="preview"
          title={
            <span style={{ display: "inline-flex", gap: 12, alignItems: "center" }}>
              {file} <span className="badge badge-accent">{mapped ? "Your column mapping" : FORMAT_NAME[result.format!]}</span>
            </span>
          }
          right={
            done == null ? (
              <div className="actions">
                {mapped && <button className="btn btn-quiet" onClick={() => setMapped(false)}>Edit mapping</button>}
                <button className="btn btn-primary kern-cut" data-tour="commit" disabled={!result.txs.length} onClick={() => commit(result)}>
                  <Icon name="plus" size={16} /> Add {result.txs.length} to ledger
                </button>
              </div>
            ) : (
              <Link className="btn btn-ghost" href="/">See overview <Icon name="arrow-right" size={16} /></Link>
            )
          }
          flush
        >
          {done != null && (
            <div className="notice notice-ok" style={{ margin: 16 }} role="status">
              <Icon name="check" size={16} /> Added {done} transaction{done === 1 ? "" : "s"}
              {done < result.txs.length ? ` (${result.txs.length - done} already in the ledger)` : ""}. You can undo this import on the Ledger page.
            </div>
          )}
          {result.skipped.length > 0 && (
            <div className="notice notice-info" style={{ margin: 16 }}>
              <Icon name="eye" size={16} />
              <div>
                Skipped {result.skipped.length} row{result.skipped.length > 1 ? "s" : ""}:
                <ul>{result.skipped.slice(0, 5).map((s) => <li key={s.row}>Line {s.row}: {s.reason}</li>)}</ul>
              </div>
            </div>
          )}
          {result.txs.some((t) => t.priceUsd == null) && (
            <div className="notice notice-info" style={{ margin: 16 }}>
              <Icon name="bolt" size={16} /> {result.txs.filter((t) => t.priceUsd == null).length} rows have no USD price. After adding, use “Fill missing prices” on the Ledger page.
            </div>
          )}
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Date</th><th>Type</th><th>Asset</th><th className="num">Amount</th><th className="num">Price</th><th className="num">Fee</th><th>Note</th></tr>
              </thead>
              <tbody>
                {result.txs.slice(0, 200).map((t) => (
                  <tr key={t.id}>
                    <td className="mono">{fmtDate(t.timestamp)}</td>
                    <td><TypeBadge type={t.type} /></td>
                    <td><Asset ticker={t.asset} /></td>
                    <td className="num">{fmtAmt(t.amount)}</td>
                    <td className="num">{fmtUsd(t.priceUsd)}</td>
                    <td className="num">{fmtUsd(t.feeUsd)}</td>
                    <td className="small muted">{t.note ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
  );
}
