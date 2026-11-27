"use client";
import { useEffect, useMemo, useState } from "react";
import { BacktestChart } from "@/components/Charts";
import { Icon } from "@/components/Icon";
import { PageHead, Panel } from "@/components/ui";
import { backtest, slicePrices, type Frequency, type PricePoint } from "@/lib/backtest";
import { BACKTEST_COINS } from "@/lib/coins";
import { fmtPct, fmtUsd } from "@/lib/format";

const FREQS: Frequency[] = ["daily", "weekly", "monthly"];

export default function BacktestPage() {
  const [coin, setCoin] = useState<string>("bitcoin");
  const [amount, setAmount] = useState(1000);
  const [freq, setFreq] = useState<Frequency>("weekly");
  const [fee, setFee] = useState(0.1);
  const [prices, setPrices] = useState<PricePoint[]>([]);
  const [source, setSource] = useState("");
  const [range, setRange] = useState<[string, string]>(["", ""]);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setError("");
    fetch(`/api/prices?coin=${coin}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        return j;
      })
      .then((j) => {
        if (!alive) return;
        setPrices(j.prices);
        setSource(j.source === "live" ? "Live · CoinGecko" : `Snapshot · CoinGecko, ${j.fetchedAt}`);
        setRange([j.prices[0][0], j.prices.at(-1)[0]]);
      })
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [coin]);

  const result = useMemo(() => {
    if (!prices.length || !range[0]) return null;
    try {
      return backtest(slicePrices(prices, range[0], range[1]), amount, freq, fee);
    } catch (e) {
      return { error: (e as Error).message } as const;
    }
  }, [prices, range, amount, freq, fee]);

  const name = BACKTEST_COINS.find((c) => c.id === coin)?.name ?? coin;
  const ok = result && !("error" in result) ? result : null;

  const rows: { k: string; d: (m: NonNullable<typeof ok>["dca"]) => string; better: "high" | "low" }[] = [
    { k: "Final value", d: (m) => fmtUsd(m.finalValue), better: "high" },
    { k: "Return", d: (m) => fmtPct(m.returnPct), better: "high" },
    { k: "Annualized (CAGR)", d: (m) => fmtPct(m.cagrPct), better: "high" },
    { k: "Worst point vs money in", d: (m) => fmtPct(-m.worstUnderwaterPct), better: "low" },
  ];
  const raw = (m: NonNullable<typeof ok>["dca"], k: string) =>
    ({ "Final value": m.finalValue, Return: m.returnPct, "Annualized (CAGR)": m.cagrPct, "Worst point vs money in": m.worstUnderwaterPct })[k]!;

  return (
    <div className="stack-lg">
      <PageHead title="DCA vs lump sum" sub={`Same money, two plans: all in on day one, or split into equal ${freq} buys. Real daily closes.`} />

      <div className="form-row rise">
        <div className="field">
          <label className="label" htmlFor="coin">Coin</label>
          <select id="coin" className="select" value={coin} onChange={(e) => setCoin(e.target.value)}>
            {BACKTEST_COINS.map((c) => (
              <option key={c.id} value={c.id}>{c.name} ({c.ticker})</option>
            ))}
          </select>
        </div>
        <div className="field" style={{ width: 140 }}>
          <label className="label" htmlFor="amt">Amount (USD)</label>
          <input id="amt" className="input mono" type="number" min={1} step={100} value={amount} onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))} />
        </div>
        <div className="field">
          <span className="label">Buy every</span>
          <div className="seg" role="group" aria-label="DCA frequency">
            {FREQS.map((f) => (
              <button key={f} type="button" aria-pressed={freq === f} onClick={() => setFreq(f)}>
                {f === "daily" ? "Day" : f === "weekly" ? "Week" : "Month"}
              </button>
            ))}
          </div>
        </div>
        <div className="field" style={{ width: 160 }}>
          <label className="label" htmlFor="from">From</label>
          <input id="from" className="input mono" type="date" value={range[0]} min={prices[0]?.[0]} max={range[1]} onChange={(e) => setRange([e.target.value, range[1]])} />
        </div>
        <div className="field" style={{ width: 160 }}>
          <label className="label" htmlFor="to">To</label>
          <input id="to" className="input mono" type="date" value={range[1]} min={range[0]} max={prices.at(-1)?.[0]} onChange={(e) => setRange([range[0], e.target.value])} />
        </div>
        <div className="field" style={{ width: 110 }}>
          <label className="label" htmlFor="fee">Fee %</label>
          <input id="fee" className="input mono" type="number" min={0} max={5} step={0.05} value={fee} onChange={(e) => setFee(Math.min(5, Math.max(0, Number(e.target.value))))} />
        </div>
      </div>

      {error && <div className="notice notice-danger" role="alert"><Icon name="close" size={16} />{error}</div>}
      {result && "error" in result && <div className="notice notice-warn"><Icon name="shield" size={16} />{result.error}</div>}

      {ok && (
        <>
          <Panel
            title={`${name}: portfolio value`}
            right={
              <div className="legend" aria-label="Legend">
                <span><i style={{ background: "var(--series-1)" }} />DCA</span>
                <span><i style={{ background: "repeating-linear-gradient(90deg, var(--series-2) 0 6px, transparent 6px 10px)" }} />Lump sum</span>
                <span><i style={{ background: "var(--text-secondary)", opacity: 0.6, height: 1 }} />DCA invested</span>
              </div>
            }
          >
            <BacktestChart data={ok.series} />
            <p className="small muted" style={{ marginTop: 12 }}>{source}. {ok.buys} DCA buys of {fmtUsd(amount / ok.buys)}. Past prices don't predict future ones.</p>
          </Panel>

          <div className="grid grid-main">
            <Panel title="Metrics" flush>
              <div className="compare">
                <div className="h">Metric</div>
                <div className="h"><i style={{ width: 10, height: 2, background: "var(--series-1)", display: "inline-block" }} />DCA</div>
                <div className="h"><i style={{ width: 10, height: 2, background: "var(--series-2)", display: "inline-block" }} />Lump sum</div>
                {rows.map((r) => {
                  const a = raw(ok.dca, r.k);
                  const b = raw(ok.lump, r.k);
                  const dcaWins = r.better === "high" ? a > b : a < b;
                  const tie = Math.abs(a - b) < 0.005;
                  return [
                    <div key={r.k} className="muted small">{r.k}</div>,
                    <div key={r.k + "a"} className={`mono ${!tie && dcaWins ? "win" : ""}`}>{r.d(ok.dca)}{!tie && dcaWins && <span className="sr-only"> (better)</span>}</div>,
                    <div key={r.k + "b"} className={`mono ${!tie && !dcaWins ? "win" : ""}`}>{r.d(ok.lump)}{!tie && !dcaWins && <span className="sr-only"> (better)</span>}</div>,
                  ];
                })}
              </div>
            </Panel>
            <Panel title="Verdict">
              <div className="stack">
                <span className={`badge ${ok.winner === "dca" ? "badge-accent" : ""}`} style={{ alignSelf: "flex-start" }}>
                  {ok.winner === "tie" ? "Tie" : ok.winner === "dca" ? "DCA came out ahead" : "Lump sum came out ahead"}
                </span>
                <p>
                  {ok.winner === "tie"
                    ? "Both plans ended level."
                    : `${ok.winner === "dca" ? "DCA" : "Lump sum"} ended ${fmtUsd(Math.abs(ok.dca.finalValue - ok.lump.finalValue))} higher.`}{" "}
                  At its worst, DCA sat {fmtPct(-ok.dca.worstUnderwaterPct)} below the money put in, against {fmtPct(-ok.lump.worstUnderwaterPct)} for lump sum. Price itself fell {fmtPct(-ok.lump.maxDrawdownPct)} peak to trough.
                </p>
                <p className="small muted">Lump sum usually wins in rising markets; DCA softens the timing risk when prices fall after you start.</p>
              </div>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
