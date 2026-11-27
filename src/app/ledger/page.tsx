"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Asset, PageHead, Panel, TypeBadge } from "@/components/ui";
import { sortTxs } from "@/lib/fifo";
import { fmtAmt, fmtDate, fmtUsd } from "@/lib/format";
import { useLedger } from "@/lib/store";

export default function LedgerPage() {
  const { txs, remove, clear, loadSample } = useLedger();
  const [source, setSource] = useState("all");
  const [q, setQ] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

  const sources = useMemo(() => ["all", ...new Set(txs.map((t) => t.source))], [txs]);
  const rows = useMemo(
    () =>
      sortTxs(txs)
        .reverse()
        .filter((t) => (source === "all" || t.source === source) && (!q || `${t.asset} ${t.type} ${t.note ?? ""}`.toLowerCase().includes(q.toLowerCase()))),
    [txs, source, q],
  );

  return (
    <div className="stack-lg">
      <PageHead
        title="Ledger"
        sub="Every transaction from every source, in one place."
        actions={
          <>
            <button className="btn btn-ghost" onClick={loadSample}><Icon name="bolt" size={16} /> Reload sample</button>
            {confirmClear ? (
              <>
                <button className="btn btn-ghost" onClick={() => setConfirmClear(false)}>Keep</button>
                <button className="btn btn-ghost" style={{ color: "var(--danger)", borderColor: "var(--danger)" }} onClick={() => { clear(); setConfirmClear(false); }}>
                  <Icon name="trash" size={16} /> Clear all {txs.length}
                </button>
              </>
            ) : (
              <button className="btn btn-quiet" onClick={() => setConfirmClear(true)} disabled={!txs.length}><Icon name="trash" size={16} /> Clear</button>
            )}
          </>
        }
      />

      <div className="form-row rise">
        <div className="field" style={{ flex: "1 1 260px" }}>
          <label className="label" htmlFor="q">Search</label>
          <input id="q" className="input" placeholder="Asset, type or note" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="field">
          <span className="label">Source</span>
          <div className="seg" role="group" aria-label="Filter by source">
            {sources.map((s) => (
              <button key={s} type="button" aria-pressed={source === s} onClick={() => setSource(s)} style={{ textTransform: "capitalize" }}>{s}</button>
            ))}
          </div>
        </div>
      </div>

      <Panel title={`${rows.length} transactions`} flush>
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
                <th>Source</th>
                <th>Note</th>
                <th><span className="sr-only">Remove</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td className="mono">{fmtDate(t.timestamp)}</td>
                  <td><TypeBadge type={t.type} /></td>
                  <td><Asset ticker={t.asset} /></td>
                  <td className="num">{fmtAmt(t.amount)}</td>
                  <td className="num">{fmtUsd(t.priceUsd)}</td>
                  <td className="num">{fmtUsd(t.feeUsd)}</td>
                  <td><span className="badge" style={{ textTransform: "capitalize" }}>{t.source}</span></td>
                  <td className="small muted" style={{ maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis" }}>{t.note ?? ""}</td>
                  <td>
                    <button className="btn btn-quiet icon-btn" aria-label={`Remove ${t.type} ${t.asset} on ${fmtDate(t.timestamp)}`} onClick={() => remove([t.id])}>
                      <Icon name="close" size={14} />
                    </button>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={9} className="muted">
                    Nothing here yet. <Link href="/import">Import a CSV</Link> or load the sample.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
