"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { Asset, PageHead, Panel, TypeBadge } from "@/components/ui";
import { GENERIC_TEMPLATE, parseCsv, type ParseResult } from "@/lib/csv";
import { fmtAmt, fmtDate, fmtUsd } from "@/lib/format";
import { useLedger } from "@/lib/store";

const FORMAT_NAME = { coinbase: "Coinbase transaction report", binance: "Binance spot trade history", generic: "Ledgerline template" };
const MAX_BYTES = 10 * 1024 * 1024;

export default function ImportPage() {
  const { add } = useLedger();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [file, setFile] = useState<string>("");
  const [result, setResult] = useState<ParseResult | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState<number | null>(null);

  const read = async (f: File) => {
    setError("");
    setDone(null);
    if (f.size > MAX_BYTES) return setError("File is over 10 MB.");
    const text = await f.text();
    const r = parseCsv(text);
    setFile(f.name);
    setResult(r);
    if (!r.format) setError("Couldn't recognise this file. Supported: Coinbase, Binance spot trade history, or the Ledgerline template.");
  };

  const template = () => {
    const url = URL.createObjectURL(new Blob([GENERIC_TEMPLATE], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "ledgerline-template.csv" }).click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="stack-lg">
      <PageHead
        title="Import CSV"
        sub="Files are read in your browser. Nothing is uploaded."
        actions={
          <button className="btn btn-ghost" onClick={template}>
            <Icon name="file" size={16} /> Template
          </button>
        }
      />

      <label
        className="drop rise"
        data-over={over}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files[0];
          if (f) read(f);
        }}
      >
        <span className="drop-icon kern-cut">
          <Icon name="upload" size={22} />
        </span>
        <strong>Drop a CSV here, or click to choose</strong>
        <span className="small muted">Coinbase · Binance spot trades · Ledgerline template</span>
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) read(f);
            e.target.value = "";
          }}
        />
      </label>

      {error && <div className="notice notice-danger" role="alert"><Icon name="close" size={16} />{error}</div>}

      {result?.format && (
        <Panel
          title={
            <span style={{ display: "inline-flex", gap: 12, alignItems: "center" }}>
              {file} <span className="badge badge-accent">{FORMAT_NAME[result.format]}</span>
            </span>
          }
          right={
            done == null ? (
              <button className="btn btn-primary kern-cut" disabled={!result.txs.length} onClick={() => setDone(add(result.txs))}>
                <Icon name="plus" size={16} /> Add {result.txs.length} to ledger
              </button>
            ) : (
              <Link className="btn btn-ghost" href="/">
                See overview <Icon name="arrow-right" size={16} />
              </Link>
            )
          }
          flush
        >
          {done != null && (
            <div className="notice notice-ok" style={{ margin: 16 }} role="status">
              <Icon name="check" size={16} /> Added {done} transaction{done === 1 ? "" : "s"}
              {done < result.txs.length ? ` (${result.txs.length - done} already in the ledger)` : ""}.
            </div>
          )}
          {result.skipped.length > 0 && (
            <div className="notice notice-info" style={{ margin: 16 }}>
              <Icon name="eye" size={16} />
              <div>
                Skipped {result.skipped.length} row{result.skipped.length > 1 ? "s" : ""}:
                <ul>
                  {result.skipped.slice(0, 5).map((s) => (
                    <li key={s.row}>Line {s.row}: {s.reason}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Asset</th>
                  <th className="num">Amount</th>
                  <th className="num">Price</th>
                  <th className="num">Fee</th>
                  <th>Note</th>
                </tr>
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
