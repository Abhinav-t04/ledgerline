"use client";
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import { motion } from "motion/react";
import { RealizedChart } from "@/components/Charts";
import { HeroFlow } from "@/components/HeroFlow";
import { Icon } from "@/components/Icon";
import { LotFlow } from "@/components/LotFlow";
import { EASE, Ticker } from "@/components/motion";
import { Segmented } from "@/components/Segmented";
import { Sparkline } from "@/components/Sparkline";
import { Asset, Gain, PageHead, Panel, Stat } from "@/components/ui";
import { useMoney } from "@/components/useMoney";
import { useSpot } from "@/components/useSpot";
import { disposalsToCsv, holdingsToCsv } from "@/lib/csv";
import { compareMethods, METHOD_LABEL, unrealized } from "@/lib/fifo";
import { fmtAmt, fmtDate, fmtMoney, fmtPct, fmtSignedMoney } from "@/lib/format";
import { fyOf, indiaReport, scheduleVdaCsv } from "@/lib/india";
import { useLedger } from "@/lib/store";
import type { CostMethod, Disposal } from "@/lib/types";

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

export default function Overview() {
  const { txs, fifo, loadSample, settings, setSettings, rates, ratesSource } = useLedger();
  const { money, signed, conv, currency } = useMoney();
  const spot = useSpot(fifo.holdings.map((h) => h.asset));
  const u = useMemo(() => unrealized(fifo.holdings, spot.prices), [fifo.holdings, spot.prices]);
  const [open, setOpen] = useState<string | null>(null);
  const [showCompare, setShowCompare] = useState(false);
  const india = settings.region === "india";

  const fys = useMemo(() => [...new Set(fifo.disposals.map((d) => fyOf(d.disposedAt)))].sort().reverse(), [fifo.disposals]);
  const [fyPick, setFy] = useState<string | null>(null);
  const fy = fyPick ?? fys[0] ?? fyOf(new Date().toISOString());
  const report = useMemo(() => (india ? indiaReport(fifo.disposals, rates, fy) : null), [india, fifo.disposals, rates, fy]);
  const comparison = useMemo(() => (showCompare ? compareMethods(txs) : []), [showCompare, txs]);

  // Realized gain in display currency: per lot, cost at its acquisition date and proceeds at the sale date
  const gainOf = (d: Disposal) => (currency === "USD" ? d.gain : d.matches.reduce((s, m) => s + conv(m.proceeds, d.disposedAt)! - conv(m.cost, m.acquiredAt)!, 0));
  const realized = fifo.disposals.reduce((s, d) => s + gainOf(d), 0);
  const series = useMemo(() => {
    let c = 0;
    const out: { date: string; cumulative: number }[] = [];
    for (const d of fifo.disposals) {
      c += gainOf(d);
      const date = d.disposedAt.slice(0, 10);
      if (out.at(-1)?.date === date) out.at(-1)!.cumulative = c;
      else out.push({ date, cumulative: c });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fifo.disposals, currency, rates]);

  if (!txs.length) {
    return (
      <div className="panel hero-grid">
        <div className="stack" style={{ gap: 20 }}>
          <span className="label">Private crypto gains and tax</span>
          <h2 className="hero-title">Every trade, one ledger, real gains.</h2>
          <p className="muted hero-lead">
            Bring in exchange files and wallets. See what each sale really made, lot by lot, under the method and country rules you choose. Everything stays in this browser, encrypted if you like.
          </p>
          <div className="actions">
            <button className="btn btn-primary kern-cut" data-tour="hero-sample" onClick={loadSample}>
              <Icon name="bolt" size={16} /> Load sample portfolio
            </button>
            <Link className="btn btn-ghost" data-tour="hero-import" href="/import">
              <Icon name="upload" size={16} /> Import a CSV
            </Link>
            <Link className="btn btn-quiet" data-tour="hero-guide" href="/guide">
              <Icon name="arrow-right" size={16} /> Guided tool
            </Link>
            <Link className="btn btn-quiet" data-tour="hero-why" href="/why">
              <Icon name="globe" size={16} /> Why this exists
            </Link>
          </div>
          <div className="feature-row" data-tour="hero-features">
            <div className="feature"><Icon name="lock" size={18} /><span><b>Encrypted</b>AES-256 vault on your device</span></div>
            <div className="feature"><Icon name="layers" size={18} /><span><b>Explained</b>Every sale traced to its lots</span></div>
            <div className="feature"><Icon name="globe" size={18} /><span><b>India-ready</b>s.115BBH and Schedule VDA</span></div>
          </div>
        </div>
        <HeroFlow />
      </div>
    );
  }

  const total = u.value || 1;
  const valueNow = conv(u.value);
  const basisNow = currency === "USD" ? u.basis : fifo.openLots.filter((l) => spot.prices[l.asset] != null).reduce((s, l) => s + conv(l.amount * l.costPerUnit, l.acquiredAt)!, 0);
  const unreal = valueNow != null ? valueNow - basisNow : undefined;

  return (
    <div className="stack-lg">
      <PageHead
        title="Overview"
        sub={`${METHOD_LABEL[settings.method]}${currency === "INR" ? ` · INR at ECB reference rates${ratesSource === "live" ? "" : " (bundled)"}` : ""}. Estimates, not tax advice.`}
        actions={
          <>
            <Segmented<CostMethod>
              label="Cost-basis method"
              value={settings.method}
              onChange={(m) => setSettings({ method: m })}
              options={[
                { value: "fifo", label: "FIFO", title: METHOD_LABEL.fifo },
                { value: "lifo", label: "LIFO", title: METHOD_LABEL.lifo },
                { value: "hifo", label: "HIFO", title: METHOD_LABEL.hifo },
                { value: "avg", label: "Avg", title: METHOD_LABEL.avg },
              ]}
            />
            <button className="btn btn-ghost" data-tour="compare" onClick={() => setShowCompare((s) => !s)} aria-expanded={showCompare}>
              <Icon name="bars" size={16} /> Compare methods
            </button>
            <button className="btn btn-ghost" data-tour="gains-csv" onClick={() => download(`ledgerline-disposals-${settings.method}.csv`, disposalsToCsv(fifo.disposals))} disabled={!fifo.disposals.length}>
              <Icon name="download" size={16} /> Gains CSV
            </button>
          </>
        }
      />

      <div className="grid grid-4">
        <Stat tour="stat-realized" className="rise" label="Realized gain" num={realized} format={(n) => fmtSignedMoney(n, currency)} signed={realized} sub={currency === "USD" ? `Short ${signed(fifo.shortTermGain)} · Long ${signed(fifo.longTermGain)}` : `${fifo.disposals.length} sales`} />
        <Stat tour="stat-unrealized" className="rise rise-2" label="Unrealized gain" loading={spot.loading && !Object.keys(spot.prices).length} num={unreal} format={(n) => fmtSignedMoney(n, currency)} signed={unreal} sub={basisNow ? `${fmtPct(((unreal ?? 0) / basisNow) * 100)} on ${fmtMoney(basisNow, currency, true)} cost` : "No priced holdings"} />
        <Stat tour="stat-value" className="rise rise-3" label="Holdings value" loading={spot.loading && !Object.keys(spot.prices).length} num={valueNow} format={(n) => fmtMoney(n, currency, true)} sub={spot.loading ? "Fetching prices…" : spot.source === "live" ? "Live prices · CoinGecko" : "Snapshot prices"} />
        <Stat tour="stat-income" className="rise rise-4" label="Income · fees" num={conv(fifo.income)} format={(n) => fmtMoney(n, currency)} sub={`${money(fifo.feesPaid)} paid in fees`} />
      </div>

      {showCompare && (
        <Panel tour="compare-panel" title="Same trades, four methods" right={<span className="small muted">Realized, all years, USD</span>} flush>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Method</th>
                  <th className="num">Realized</th>
                  <th className="num">Gains</th>
                  <th className="num">Losses</th>
                  <th className="num">Cost left in holdings</th>
                  <th><span className="sr-only">Use</span></th>
                </tr>
              </thead>
              <tbody>
                {comparison.map((c) => (
                  <tr key={c.method}>
                    <td>{METHOD_LABEL[c.method]} {c.method === settings.method && <span className="badge badge-accent">In use</span>}</td>
                    <td className="num"><Gain value={c.realized}>{fmtSignedMoney(c.realized)}</Gain></td>
                    <td className="num">{fmtMoney(c.gains)}</td>
                    <td className="num">{fmtMoney(c.losses)}</td>
                    <td className="num">{fmtMoney(c.remainingBasis)}</td>
                    <td>{c.method !== settings.method && <button className="btn btn-quiet btn-sm" onClick={() => setSettings({ method: c.method })}>Use</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted" style={{ padding: "12px 20px" }}>
            The total cost is the same under every method; it only moves between this year&apos;s sales and what you still hold. Which methods are allowed depends on your country. Ask a tax professional before switching.
          </p>
        </Panel>
      )}

      {report && (
        <Panel
          tour="india"
          title={`India · VDA tax, FY ${report.fy}`}
          right={
            <div className="actions">
              <select className="select" style={{ width: "auto", height: 34 }} value={fy} onChange={(e) => setFy(e.target.value)} aria-label="Financial year">
                {(fys.length ? fys : [fy]).map((f) => <option key={f} value={f}>FY {f}</option>)}
              </select>
              <button className="btn btn-ghost btn-sm" data-tour="india-csv" disabled={!report.rows.length} onClick={() => download(`schedule-vda-FY${report.fy}.csv`, scheduleVdaCsv(report.rows))}>
                <Icon name="download" size={14} /> Schedule VDA CSV
              </button>
            </div>
          }
        >
          <div className="grid grid-4" style={{ gap: 0 }}>
            <div className="stat" style={{ padding: "0 20px 0 0" }}>
              <span className="label">Taxable income</span>
              <Ticker className="stat-value" value={report.taxableInr} format={(n) => fmtMoney(n, "INR", true)} />
              <span className="stat-sub">Sum of gains only</span>
            </div>
            <div className="stat" style={{ padding: "0 20px" }}>
              <span className="label">Tax at 30%</span>
              <Ticker className="stat-value" value={report.taxAt30Inr} format={(n) => fmtMoney(n, "INR", true)} />
              <span className="stat-sub">Plus surcharge and cess as applicable</span>
            </div>
            <div className="stat" style={{ padding: "0 20px" }}>
              <span className="label">Losses not allowed</span>
              <Ticker className={`stat-value ${report.ignoredLossInr < 0 ? "down" : ""}`} value={report.ignoredLossInr} format={(n) => fmtMoney(n, "INR", true)} />
              <span className="stat-sub">Net result {fmtSignedMoney(report.netInr, "INR")}</span>
            </div>
            <div className="stat" style={{ padding: "0 0 0 20px" }}>
              <span className="label">1% TDS (estimate)</span>
              <Ticker className="stat-value" value={report.tdsEstimateInr} format={(n) => fmtMoney(n, "INR", true)} />
              <span className="stat-sub">Check Form 26AS for actual</span>
            </div>
          </div>
          <p className="small muted" style={{ marginTop: 16 }}>
            Under s.115BBH each transfer stands alone: only the cost of acquisition is deducted (fees aren&apos;t), and a loss counts as nil. It can&apos;t reduce gains on other coins or be carried forward.
            Cost is converted at the rate on the buy date, sale value at the rate on the sale date. {report.rows.some((r) => r.rateGap) && "Some dates fall outside the loaded rates; check those rows."}
          </p>
        </Panel>
      )}

      {fifo.warnings.length > 0 && (
        <div className="notice notice-warn" role="status" data-tour="warnings">
          <Icon name="shield" size={16} />
          <div>
            <strong>{fifo.warnings.length} {fifo.warnings.length > 1 ? "items need" : "item needs"} a look</strong>
            <ul>
              {fifo.warnings.slice(0, 4).map((w) => <li key={w}>{w}</li>)}
            </ul>
            {fifo.warnings.some((w) => /no price/.test(w)) && <Link href="/ledger">Fill missing prices on the Ledger page</Link>}
          </div>
        </div>
      )}

      <div className="grid grid-main">
        <Panel tour="chart" title="Realized gain over time" right={<span className="small muted">{fifo.disposals.length} sales</span>}>
          {series.length ? <RealizedChart data={series} currency={currency} /> : <p className="muted">No sales yet. Gains appear here once you sell.</p>}
        </Panel>
        <Panel tour="allocation" title="Allocation">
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
        tour="holdings"
        title="Holdings"
        right={
          <button className="btn btn-quiet btn-sm" data-tour="export-holdings" onClick={() => download("ledgerline-holdings.csv", holdingsToCsv(u.rows))}>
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
                <th className="num">90 days</th>
              </tr>
            </thead>
            <tbody>
              {u.rows.map((h) => (
                <tr key={h.asset}>
                  <td><Asset ticker={h.asset} /></td>
                  <td className="num">{fmtAmt(h.amount)}</td>
                  <td className="num">{money(h.avgCost)}</td>
                  <td className="num">{money(h.price)}</td>
                  <td className="num">{money(h.value)}</td>
                  <td className="num"><Gain value={h.pnl}>{signed(h.pnl)}</Gain></td>
                  <td className="num"><Sparkline asset={h.asset} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel tour="sales" title="Sales" right={<span className="small muted">Click a sale to see which lots it used</span>} flush>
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
              {[...fifo.disposals].reverse().map((d) => {
                const isOpen = open === d.txId;
                const g = gainOf(d);
                return (
                  <Fragment key={d.txId}>
                    <tr>
                      <td className="mono">
                        <button className="row-btn" onClick={() => setOpen(isOpen ? null : d.txId)} aria-expanded={isOpen} aria-controls={`trail-${d.txId}`}>
                          <span className="chev" data-open={isOpen}><Icon name="chevron" size={14} /></span>
                          {fmtDate(d.disposedAt)}
                        </button>
                      </td>
                      <td><Asset ticker={d.asset} /></td>
                      <td className="num">{fmtAmt(d.amount)}</td>
                      <td className="num">{money(d.proceeds, d.disposedAt)}</td>
                      <td className="num">{currency === "USD" ? money(d.costBasis) : fmtMoney(d.matches.reduce((s, m) => s + conv(m.cost, m.acquiredAt)!, 0), currency)}</td>
                      <td className="num"><Gain value={g}>{fmtSignedMoney(g, currency)}</Gain></td>
                      <td><span className="badge">{d.term === "long" ? "Long" : d.term === "mixed" ? "Mixed" : "Short"} · {d.holdingDays}d</span></td>
                    </tr>
                    {isOpen && (
                      <tr className="expand-row" id={`trail-${d.txId}`}>
                        <td colSpan={7}>
                          <motion.div className="trail" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE }}>
                            <span className="small">
                              Sold {fmtAmt(d.amount)} {d.asset} at {money(d.priceUsd, d.disposedAt)} each{d.feeUsd ? `, fee ${money(d.feeUsd, d.disposedAt)}` : ""}. {METHOD_LABEL[settings.method]} used {d.matches.length} lot{d.matches.length > 1 ? "s" : ""}:
                            </span>
                            <LotFlow d={d} money={(usd, date) => money(usd, date)} />
                            <table>
                              <thead>
                                <tr>
                                  <th>Bought</th>
                                  <th className="num">Units</th>
                                  <th className="num">Cost</th>
                                  <th className="num">Share of proceeds</th>
                                  <th className="num">Gain</th>
                                  <th>Held</th>
                                </tr>
                              </thead>
                              <tbody>
                                {d.matches.map((m, i) => (
                                  <tr key={i}>
                                    <td className="mono">{m.lotTxId === "unmatched" ? <span className="badge badge-warn">No matching buy</span> : fmtDate(m.acquiredAt)}</td>
                                    <td className="num">{fmtAmt(m.amount)}</td>
                                    <td className="num">{money(m.cost, m.acquiredAt)}</td>
                                    <td className="num">{money(m.proceeds, d.disposedAt)}</td>
                                    <td className="num"><Gain value={m.gain}>{fmtSignedMoney(conv(m.proceeds, d.disposedAt)! - conv(m.cost, m.acquiredAt)!, currency)}</Gain></td>
                                    <td>{m.holdingDays}d · {m.term}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </motion.div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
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
