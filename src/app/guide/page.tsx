"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { DUR, EASE } from "@/components/motion";
import { Segmented } from "@/components/Segmented";
import { useToast } from "@/components/Toaster";
import { PageHead, Panel } from "@/components/ui";
import { useMoney } from "@/components/useMoney";
import { disposalsToCsv, holdingsToCsv } from "@/lib/csv";
import { compareMethods, METHOD_LABEL } from "@/lib/fifo";
import { fmtDate, fmtMoney } from "@/lib/format";
import { fyOf, indiaReport, scheduleVdaCsv } from "@/lib/india";
import { missingPrices } from "@/lib/pricing";
import { useLedger } from "@/lib/store";
import type { CostMethod } from "@/lib/types";

const STEPS = ["Country", "Bring your trades", "Check the data", "Pick a method", "Review", "Export"] as const;

function save(name: string, text: string, type = "text/csv") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function GuidePage() {
  const { txs, fifo, settings, setSettings, loadSample, rates } = useLedger();
  const { money, signed } = useMoney();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const india = settings.region === "india";

  const missing = useMemo(() => missingPrices(txs), [txs]);
  const noPrice = useMemo(() => txs.filter((t) => (t.type === "buy" || t.type === "sell" || t.type === "income") && t.priceUsd == null).length, [txs]);
  const assets = useMemo(() => [...new Set(txs.map((t) => t.asset))].sort(), [txs]);
  const range = useMemo(() => {
    if (!txs.length) return null;
    const ds = txs.map((t) => t.timestamp).sort();
    return [ds[0], ds.at(-1) as string];
  }, [txs]);
  const comparison = useMemo(() => (step === 3 ? compareMethods(txs) : []), [step, txs]);
  const fys = useMemo(() => [...new Set(fifo.disposals.map((d) => fyOf(d.disposedAt)))].sort().reverse(), [fifo.disposals]);
  const report = useMemo(() => (india && fys[0] ? indiaReport(fifo.disposals, rates, fys[0]) : null), [india, fifo.disposals, rates, fys]);

  const done = [true, txs.length > 0, txs.length > 0 && noPrice === 0, true, fifo.disposals.length > 0, false];
  const canNext = step === 1 ? txs.length > 0 : true;

  return (
    <div className="stack-lg">
      <PageHead title="Guided tool" sub="Six short steps from an exchange file to a tax-ready export. Nothing here is saved anywhere but this browser." />

      <ol className="stepper" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button className={`step ${i === step ? "on" : ""} ${done[i] && i < step ? "done" : ""}`} onClick={() => setStep(i)} aria-current={i === step ? "step" : undefined}>
              <span className="step-dot">{done[i] && i < step ? <Icon name="check" size={14} /> : i + 1}</span>
              <span className="step-label">{s}</span>
            </button>
          </li>
        ))}
      </ol>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: DUR.base, ease: EASE }}>
          {step === 0 && (
            <Panel title="Which tax rules apply to you?">
              <div className="stack">
                <p className="muted" style={{ margin: 0 }}>This decides how gains are worked out and which extra reports appear. You can change it any time in Settings.</p>
                <Segmented label="Tax rules" value={settings.region} onChange={(r) => setSettings({ region: r })} options={[{ value: "standard", label: "Standard (USD)" }, { value: "india", label: "India (VDA, INR)" }]} />
                <p className="small muted" style={{ margin: 0 }}>
                  {india
                    ? "India mode: flat 30% on each gain, only the cost of acquisition is deductible (fees are excluded), losses show as nil with no set-off, a 1% TDS estimate, financial years April to March, amounts in INR."
                    : "Standard mode: gains are sale proceeds minus cost basis under the method you pick next, short or long term by holding period, shown in USD."}
                </p>
              </div>
            </Panel>
          )}

          {step === 1 && (
            <Panel title="Bring in your trades" right={txs.length ? <span className="badge badge-up"><Icon name="check" size={12} /> {txs.length} transactions loaded</span> : undefined}>
              <div className="grid grid-3">
                <div className="choice">
                  <Icon name="upload" size={22} />
                  <b>I have an exchange file</b>
                  <p className="small muted">Coinbase or Binance CSV, or any CSV: the importer lets you point to the date, asset and amount columns.</p>
                  <Link className="btn btn-primary kern-cut btn-sm" href="/import">Open the importer</Link>
                </div>
                <div className="choice">
                  <Icon name="wallet" size={22} />
                  <b>I have an Ethereum wallet</b>
                  <p className="small muted">Paste an address, or try a real public donation wallet. No API key needed.</p>
                  <Link className="btn btn-ghost btn-sm" href="/wallet">Open the wallet explorer</Link>
                </div>
                <div className="choice">
                  <Icon name="bolt" size={22} />
                  <b>Just show me how it works</b>
                  <p className="small muted">Loads a made-up portfolio with buys, sells, staking income and a wallet transfer.</p>
                  <button className="btn btn-ghost btn-sm" onClick={() => { loadSample(); toast({ tone: "ok", text: "Sample portfolio loaded." }); }}>Load the sample</button>
                </div>
              </div>
              <p className="small muted" style={{ marginBottom: 0 }}>Come back to this page after importing; your progress here is just the data in the ledger.</p>
            </Panel>
          )}

          {step === 2 && (
            <Panel title="Does the data look right?">
              {!txs.length ? (
                <p className="muted" style={{ margin: 0 }}>Nothing loaded yet. Go back one step to bring in your trades.</p>
              ) : (
                <div className="stack">
                  <ul className="checks">
                    <li className="ok"><Icon name="check" size={16} /> {txs.length} transactions across {assets.length} assets ({assets.slice(0, 8).join(", ")}{assets.length > 8 ? "…" : ""})</li>
                    {range && <li className="ok"><Icon name="check" size={16} /> From {fmtDate(range[0])} to {fmtDate(range[1])}</li>}
                    <li className={noPrice ? "warn" : "ok"}>
                      <Icon name={noPrice ? "bell" : "check"} size={16} /> {noPrice ? `${noPrice} entries have no price. ${missing.targets.length} can be looked up automatically on the Ledger page.` : "Every buy, sale and income entry has a price"}
                    </li>
                    {fifo.warnings.length ? fifo.warnings.slice(0, 4).map((w) => <li key={w} className="warn"><Icon name="bell" size={16} /> {w}</li>) : <li className="ok"><Icon name="check" size={16} /> No sale uses coins you never recorded buying</li>}
                  </ul>
                  <div className="actions">
                    <Link className="btn btn-ghost btn-sm" href="/ledger">Fix on the Ledger page</Link>
                  </div>
                </div>
              )}
            </Panel>
          )}

          {step === 3 && (
            <Panel title="Pick a cost-basis method">
              <div className="stack">
                <p className="muted" style={{ margin: 0 }}>The method decides which purchase each sale is matched against. Below is what each one would give on your data. Check which methods your tax authority allows before choosing.</p>
                <div className="grid grid-4">
                  {comparison.map((c) => {
                    const on = settings.method === c.method;
                    return (
                      <button key={c.method} className={`pick ${on ? "on" : ""}`} onClick={() => setSettings({ method: c.method as CostMethod })} aria-pressed={on}>
                        <span className="small muted">{METHOD_LABEL[c.method]}</span>
                        <b className="mono">{signed(c.realized)}</b>
                        <span className="small muted">realized gain</span>
                        {on && <span className="badge badge-up"><Icon name="check" size={12} /> Using this</span>}
                      </button>
                    );
                  })}
                </div>
                {!txs.length && <p className="small muted" style={{ margin: 0 }}>Load some trades first to see real figures.</p>}
              </div>
            </Panel>
          )}

          {step === 4 && (
            <Panel title="Review the result" right={<span className="badge">{METHOD_LABEL[settings.method]}</span>}>
              {!txs.length ? (
                <p className="muted" style={{ margin: 0 }}>Nothing to review yet.</p>
              ) : (
                <div className="stack">
                  <div className="grid grid-4">
                    <div><span className="small muted">Realized gain</span><div className="why-big">{money(fifo.realizedGain)}</div></div>
                    <div><span className="small muted">Short-term</span><div className="why-big">{money(fifo.shortTermGain)}</div></div>
                    <div><span className="small muted">Long-term</span><div className="why-big">{money(fifo.longTermGain)}</div></div>
                    <div><span className="small muted">Income</span><div className="why-big">{money(fifo.income)}</div></div>
                  </div>
                  {report && (
                    <p className="small" style={{ margin: 0 }}>
                      India, FY {report.fy}: taxable gain {fmtMoney(report.taxableInr, "INR")} · tax at 30% before cess {fmtMoney(report.taxAt30Inr, "INR")} · TDS estimate {fmtMoney(report.tdsEstimateInr, "INR")}. Losses are reported as nil.
                    </p>
                  )}
                  <p className="small muted" style={{ margin: 0 }}>Open any sale on the Overview page to see the exact purchases it used. That is the page to show an accountant.</p>
                  <div className="actions"><Link className="btn btn-ghost btn-sm" href="/">Open the Overview</Link></div>
                </div>
              )}
            </Panel>
          )}

          {step === 5 && (
            <Panel title="Export your files">
              <div className="stack">
                <p className="muted" style={{ margin: 0 }}>These are working files for your accountant or your own return. They are not filed anywhere.</p>
                <div className="actions">
                  <button className="btn btn-primary kern-cut" disabled={!fifo.disposals.length} onClick={() => save(`ledgerline-disposals-${settings.method}.csv`, disposalsToCsv(fifo.disposals))}><Icon name="download" size={16} /> Gains CSV</button>
                  <button className="btn btn-ghost" disabled={!fifo.holdings.length} onClick={() => save("ledgerline-holdings.csv", holdingsToCsv(fifo.holdings.map((h) => ({ asset: h.asset, amount: h.amount, costBasis: h.costBasis }))))}><Icon name="download" size={16} /> Holdings CSV</button>
                  {report && <button className="btn btn-ghost" disabled={!report.rows.length} onClick={() => save(`schedule-vda-FY${report.fy}.csv`, scheduleVdaCsv(report.rows))}><Icon name="download" size={16} /> Schedule VDA working CSV</button>}
                  <Link className="btn btn-quiet" href="/settings">Back up everything</Link>
                </div>
                <p className="small muted" style={{ margin: 0 }}>Not tax advice. Have a qualified accountant review before you file. <Link href="/why#faq">Read the FAQ</Link>.</p>
              </div>
            </Panel>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="actions" style={{ justifyContent: "space-between" }}>
        <button className="btn btn-quiet" data-tour="g-back" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Back</button>
        {step < STEPS.length - 1 ? (
          <button className="btn btn-primary kern-cut" data-tour="g-next" onClick={() => setStep((s) => s + 1)} disabled={!canNext}>
            Next: {STEPS[step + 1]} <Icon name="arrow-right" size={16} />
          </button>
        ) : (
          <Link className="btn btn-primary kern-cut" href="/">Done: go to Overview</Link>
        )}
      </div>
    </div>
  );
}
