"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Segmented } from "@/components/Segmented";
import { useToast } from "@/components/Toaster";
import { Asset, PageHead, Panel, TypeBadge } from "@/components/ui";
import { sortTxs } from "@/lib/fifo";
import { fmtAmt, fmtDate, fmtUsd } from "@/lib/format";
import { applyPrices, missingPrices, uniqueLookups } from "@/lib/pricing";
import { useLedger } from "@/lib/store";

export default function LedgerPage() {
  const { txs, batches, remove, removeBatch, clear, loadSample, replaceTxs, snapshot, restore } = useLedger();
  const toast = useToast();
  /** Run a change and offer Undo in a toast */
  const undoable = (text: string, change: () => void) => {
    const before = snapshot();
    change();
    toast({ tone: "info", text, action: { label: "Undo", run: () => restore(before) } });
  };
  const [source, setSource] = useState("all");
  const [q, setQ] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [filling, setFilling] = useState<{ done: number; total: number } | null>(null);
  const [fillMsg, setFillMsg] = useState<{ tone: "ok" | "warn"; text: string } | null>(null);

  const sources = useMemo(() => ["all", ...new Set(txs.map((t) => t.source))], [txs]);
  const rows = useMemo(
    () => sortTxs(txs).reverse().filter((t) => (source === "all" || t.source === source) && (!q || `${t.asset} ${t.type} ${t.note ?? ""}`.toLowerCase().includes(q.toLowerCase()))),
    [txs, source, q],
  );
  const missing = useMemo(() => missingPrices(txs), [txs]);

  const fill = async () => {
    const lookups = uniqueLookups(missing.targets);
    const prices: Record<string, number> = {};
    let failed = 0;
    setFillMsg(null);
    setFilling({ done: 0, total: lookups.length });
    for (const [i, l] of lookups.entries()) {
      try {
        const r = await fetch(`/api/history?coin=${l.coinId}&date=${l.date}`);
        if (r.status === 429) {
          // Respect the server's limit, then retry this one once
          await new Promise((res) => setTimeout(res, Number(r.headers.get("Retry-After") ?? 5) * 1000));
          const again = await fetch(`/api/history?coin=${l.coinId}&date=${l.date}`);
          if (again.ok) prices[`${l.coinId}|${l.date}`] = (await again.json()).usd;
          else failed++;
        } else if (r.ok) prices[`${l.coinId}|${l.date}`] = (await r.json()).usd;
        else failed++;
      } catch {
        failed++;
      }
      setFilling({ done: i + 1, total: lookups.length });
      await new Promise((res) => setTimeout(res, 250)); // be gentle with the public API
    }
    const r = applyPrices(txs, prices);
    if (r.filled) {
      const before = snapshot();
      replaceTxs(r.txs);
      toast({ tone: "ok", text: `Filled ${r.filled} price${r.filled === 1 ? "" : "s"}`, action: { label: "Undo", run: () => restore(before) } });
    }
    setFilling(null);
    setFillMsg({ tone: failed ? "warn" : "ok", text: `Filled ${r.filled} price${r.filled === 1 ? "" : "s"} from CoinGecko daily closes.${failed ? ` ${failed} lookup${failed > 1 ? "s" : ""} failed; try again later or edit the CSV.` : ""}` });
  };

  return (
    <div className="stack-lg">
      <PageHead
        title="Ledger"
        sub="Every transaction from every source, in one place."
        actions={
          <>
            <button className="btn btn-ghost" data-tour="reload-sample" onClick={loadSample}><Icon name="bolt" size={16} /> Reload sample</button>
            {confirmClear ? (
              <>
                <button className="btn btn-ghost" onClick={() => setConfirmClear(false)}>Keep</button>
                <button className="btn btn-ghost" style={{ color: "var(--danger)", borderColor: "var(--danger)" }} onClick={() => { undoable(`Cleared ${txs.length} transactions`, clear); setConfirmClear(false); }}>
                  <Icon name="trash" size={16} /> Clear all {txs.length}
                </button>
              </>
            ) : (
              <button className="btn btn-quiet" data-tour="clear" onClick={() => setConfirmClear(true)} disabled={!txs.length}><Icon name="trash" size={16} /> Clear</button>
            )}
          </>
        }
      />

      {(missing.targets.length > 0 || missing.unsupported.length > 0) && (
        <div className="notice notice-warn" role="status" data-tour="missing-prices">
          <Icon name="bolt" size={16} />
          <div style={{ flex: 1 }}>
            <strong>{missing.targets.length} transaction{missing.targets.length === 1 ? " is" : "s are"} missing a USD price</strong>, usually crypto-to-crypto trades. Without one, the sale is skipped or its cost counts as zero.
            {missing.unsupported.length > 0 && <> No price source for: {missing.unsupported.join(", ")}.</>}
            {missing.targets.length > 0 && (
              <div className="actions" style={{ marginTop: 8 }}>
                <button className="btn btn-ghost btn-sm" onClick={fill} disabled={!!filling}>
                  {filling ? `Looking up ${filling.done}/${filling.total}…` : `Fill ${uniqueLookups(missing.targets).length} prices from CoinGecko`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      {fillMsg && <div className={`notice notice-${fillMsg.tone}`} role="status"><Icon name="check" size={16} />{fillMsg.text}</div>}

      {batches.length > 0 && (
        <Panel tour="imports" title="Imports" right={<span className="small muted">Undo a whole import in one go</span>} flush>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Imported</th><th>File or source</th><th className="num">Transactions</th><th><span className="sr-only">Undo</span></th></tr></thead>
              <tbody>
                {[...batches].reverse().map((b) => (
                  <tr key={b.id}>
                    <td className="mono">{fmtDate(b.createdAt)}</td>
                    <td>{b.label} <span className="badge" style={{ textTransform: "capitalize" }}>{b.source}</span></td>
                    <td className="num">{b.count}</td>
                    <td style={{ textAlign: "right" }}>
                      <button className="btn btn-quiet btn-sm" onClick={() => undoable(`Removed ${b.count} transactions from ${b.label}`, () => removeBatch(b.id))}>
                        Undo import
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <div className="form-row rise" data-tour="filters">
        <div className="field" style={{ flex: "1 1 260px" }}>
          <label className="label" htmlFor="q">Search</label>
          <input id="q" className="input" placeholder="Asset, type or note" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="field">
          <span className="label">Source</span>
          <Segmented label="Filter by source" value={source} onChange={setSource} options={sources.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))} />
        </div>
      </div>

      <Panel tour="tx-table" title={`${rows.length} transactions`} flush>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th><th>Type</th><th>Asset</th><th className="num">Amount</th><th className="num">Price</th><th className="num">Fee</th><th>Source</th><th>Note</th>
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
                  <td className="num">
                    {fmtUsd(t.priceUsd)}
                    {t.priceSource === "filled" && <span className="badge" title="Filled from CoinGecko daily close" style={{ marginLeft: 6 }}>filled</span>}
                  </td>
                  <td className="num">{fmtUsd(t.feeUsd)}</td>
                  <td><span className="badge" style={{ textTransform: "capitalize" }}>{t.source}</span></td>
                  <td className="small muted" style={{ maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis" }}>{t.note ?? ""}</td>
                  <td>
                    <button className="btn btn-quiet icon-btn" aria-label={`Remove ${t.type} ${t.asset} on ${fmtDate(t.timestamp)}`} onClick={() => undoable(`Removed ${t.type.replace("_", " ")} of ${fmtAmt(t.amount)} ${t.asset}`, () => remove([t.id]))}>
                      <Icon name="close" size={14} />
                    </button>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr><td colSpan={9} className="muted">Nothing here yet. <Link href="/import">Import a CSV</Link> or load the sample.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
