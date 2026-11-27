"use client";
import Link from "next/link";
import { useMemo } from "react";
import { RealizedChart } from "@/components/Charts";
import { Icon } from "@/components/Icon";
import { Asset, Gain, PageHead, Panel, Stat } from "@/components/ui";
import { useSpot } from "@/components/useSpot";
import { disposalsToCsv, holdingsToCsv } from "@/lib/csv";
import { unrealized } from "@/lib/fifo";
import { fmtAmt, fmtDate, fmtPct, fmtSigned, fmtUsd } from "@/lib/format";
import { useLedger } from "@/lib/store";

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

export default function Overview() {
  const { txs, ready, fifo, loadSample } = useLedger();
  const spot = useSpot(fifo.holdings.map((h) => h.asset));
  const u = useMemo(() => unrealized(fifo.holdings, spot.prices), [fifo.holdings, spot.prices]);
  const years = [...new Set(fifo.disposals.map((d) => d.disposedAt.slice(0, 4)))].sort();

  if (!ready) return null;
  if (!txs.length) {
    return (
      <div className="panel empty rise">
        <span className="label">Ledgerline</span>
        <h2>Every trade, one ledger, real gains.</h2>
        <p>Import an exchange CSV or an Ethereum wallet. Ledgerline matches every sale to the coins you bought first (FIFO) and shows what you actually made.</p>
        <div className="actions">
          <button className="btn btn-primary kern-cut" onClick={loadSample}>
            <Icon name="bolt" size={16} /> Load sample portfolio
          </button>
          <Link className="btn btn-ghost" href="/import">
            <Icon name="upload" size={16} /> Import a CSV
          </Link>
        </div>
      </div>
    );
  }

  const total = u.value || 1;
  return (
    <div className="stack-lg">
      <PageHead
        title="Overview"
        sub="Gains use FIFO cost basis. Figures are estimates, not tax advice."
        actions={
          <button className="btn btn-ghost" onClick={() => download(`ledgerline-disposals.csv`, disposalsToCsv(fifo.disposals))} disabled={!fifo.disposals.length}>
            <Icon name="download" size={16} /> Export tax CSV
          </button>
        }
      />

      <div className="grid grid-4">
        <Stat className="rise" label="Realized gain" value={fmtSigned(fifo.realizedGain)} signed={fifo.realizedGain} sub={`Short ${fmtSigned(fifo.shortTermGain)} · Long ${fmtSigned(fifo.longTermGain)}`} />
        <Stat className="rise rise-2" label="Unrealized gain" value={fmtSigned(u.pnl)} signed={u.pnl} sub={u.basis ? `${fmtPct((u.pnl / u.basis) * 100)} on ${fmtUsd(u.basis, true)} cost` : "No priced holdings"} />
        <Stat className="rise rise-3" label="Holdings value" value={fmtUsd(u.value, true)} sub={spot.loading ? "Fetching prices…" : spot.source === "live" ? "Live prices · CoinGecko" : "Snapshot prices"} />
        <Stat className="rise rise-4" label="Income · fees" value={fmtUsd(fifo.income)} sub={`${fmtUsd(fifo.feesPaid)} paid in fees`} />
      </div>

      {fifo.warnings.length > 0 && (
        <div className="notice notice-warn" role="status">
          <Icon name="shield" size={16} />
          <div>
            <strong>{fifo.warnings.length} {fifo.warnings.length > 1 ? "items need" : "item needs"} a look</strong>
            <ul>
              {fifo.warnings.slice(0, 4).map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="grid grid-main">
        <Panel title="Realized gain over time" right={<span className="small muted">{fifo.disposals.length} disposals</span>}>
          {fifo.realizedSeries.length ? <RealizedChart data={fifo.realizedSeries} /> : <p className="muted">No sales yet. Gains appear here once you sell.</p>}
        </Panel>
        <Panel title="Allocation">
          <div className="stack">
            {u.rows.map((h) => {
              const share = h.value != null ? (h.value / total) * 100 : 0;
              return (
                <div key={h.asset} className="stack" style={{ gap: 6 }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <Asset ticker={h.asset} />
                    <span className="mono small">{h.value != null ? `${share.toFixed(1)}%` : "no price"}</span>
                  </div>
                  <div style={{ height: 6, background: "var(--bg-raised)", borderRadius: 2 }}>
                    <div style={{ width: `${share}%`, height: "100%", background: "var(--series-1)", borderRadius: 2, transition: "width var(--dur-slow) var(--ease-standard)" }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      <Panel
        title="Holdings"
        right={
          <button className="btn btn-quiet btn-sm" onClick={() => download("ledgerline-holdings.csv", holdingsToCsv(u.rows))}>
            <Icon name="download" size={14} /> Export holdings
          </button>
        }
        flush
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Asset</th>
                <th className="num">Amount</th>
                <th className="num">Avg cost</th>
                <th className="num">Price</th>
                <th className="num">Value</th>
                <th className="num">Unrealized</th>
              </tr>
            </thead>
            <tbody>
              {u.rows.map((h) => (
                <tr key={h.asset}>
                  <td><Asset ticker={h.asset} /></td>
                  <td className="num">{fmtAmt(h.amount)}</td>
                  <td className="num">{fmtUsd(h.avgCost)}</td>
                  <td className="num">{fmtUsd(h.price)}</td>
                  <td className="num">{fmtUsd(h.value)}</td>
                  <td className="num"><Gain value={h.pnl}>{fmtSigned(h.pnl)}</Gain></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Disposals" right={<span className="small muted">{years.join(", ")}</span>} flush>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Asset</th>
                <th className="num">Amount</th>
                <th className="num">Proceeds</th>
                <th className="num">Cost basis</th>
                <th className="num">Gain</th>
                <th>Term</th>
              </tr>
            </thead>
            <tbody>
              {[...fifo.disposals].reverse().map((d) => (
                <tr key={d.txId}>
                  <td className="mono">{fmtDate(d.disposedAt)}</td>
                  <td><Asset ticker={d.asset} /></td>
                  <td className="num">{fmtAmt(d.amount)}</td>
                  <td className="num">{fmtUsd(d.proceeds)}</td>
                  <td className="num">{fmtUsd(d.costBasis)}</td>
                  <td className="num"><Gain value={d.gain}>{fmtSigned(d.gain)}</Gain></td>
                  <td><span className="badge">{d.term === "long" ? "Long" : "Short"} · {d.holdingDays}d</span></td>
                </tr>
              ))}
              {!fifo.disposals.length && (
                <tr><td colSpan={7} className="muted">No sales yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
