"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Ticker } from "@/components/motion";
import { Segmented } from "@/components/Segmented";
import { BacktestChart } from "@/components/Charts";
import { Icon } from "@/components/Icon";
import { PageHead, Panel } from "@/components/ui";
import { backtest, slicePrices, type Frequency, type PricePoint } from "@/lib/backtest";
import { BACKTEST_COINS } from "@/lib/coins";
import { fmtDate, fmtPct, fmtUsd } from "@/lib/format";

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

  // ---------- playback: DCA vs lump sum, day by day ----------
  const reduce = useReducedMotion();
  const [t, setT] = useState<number | null>(null); // null = show everything
  const [playing, setPlaying] = useState(false);
  const raf = useRef(0);
  useEffect(() => {
    setT(null);
    setPlaying(false);
  }, [ok]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const play = () => {
    if (!ok) return;
    const last = ok.series.length - 1;
    if (reduce) return setT(last);
    const startIdx = t == null || t >= last ? 0 : t;
    const ms = 6000 * ((last - startIdx) / last);
    const t0 = performance.now();
    setPlaying(true);
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms);
      const idx = Math.round(startIdx + (last - startIdx) * k);
      setT(idx);
      if (k < 1) raf.current = requestAnimationFrame(step);
      else setPlaying(false);
    };
    raf.current = requestAnimationFrame(step);
  };
  const pause = () => {
    cancelAnimationFrame(raf.current);
    setPlaying(false);
  };
  const shown = ok ? (t == null ? ok.series : ok.series.slice(0, t + 1)) : [];
  const now = shown.at(-1);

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

      <div className="form-row rise" data-tour="bt-form">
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
          <Segmented<Frequency> label="DCA frequency" value={freq} onChange={setFreq} options={FREQS.map((f) => ({ value: f, label: f === "daily" ? "Day" : f === "weekly" ? "Week" : "Month" }))} />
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
            tour="bt-chart"
            title={`${name}: portfolio value`}
            right={
              <div className="legend" aria-label="Legend">
                <span><i style={{ background: "var(--series-1)" }} />DCA</span>
                <span><i style={{ background: "repeating-linear-gradient(90deg, var(--series-2) 0 6px, transparent 6px 10px)" }} />Lump sum</span>
                <span><i style={{ background: "var(--text-secondary)", opacity: 0.6, height: 1 }} />DCA invested</span>
              </div>
            }
          >
            {now && (
              <div className="race" style={{ marginBottom: 16 }} aria-live="off" data-tour="bt-race">
                <div className="race-cell"><span className="label">Day</span><div className="stat-value mono" style={{ fontSize: 18 }}>{fmtDate(now.date)}</div></div>
                <div className="race-cell"><span className="label" style={{ color: "var(--series-1)" }}>DCA</span><Ticker className="stat-value" value={now.dca} format={(n) => fmtUsd(n)} /><div className="small muted">invested {fmtUsd(now.dcaInvested)}</div></div>
                <div className="race-cell"><span className="label" style={{ color: "var(--series-2)" }}>Lump sum</span><Ticker className="stat-value" value={now.lump} format={(n) => fmtUsd(n)} /><div className="small muted">invested {fmtUsd(amount)}</div></div>
              </div>
            )}
            <BacktestChart data={shown} full={ok.series} />
            <div className="player" style={{ margin: "12px -20px -20px" }} data-tour="bt-player">
              <button className="btn btn-primary kern-cut btn-sm" onClick={playing ? pause : play} aria-label={playing ? "Pause playback" : "Play the year day by day"}>
                <Icon name={playing ? "clock" : "bolt"} size={14} /> {playing ? "Pause" : t != null && t < ok.series.length - 1 ? "Resume" : "Play the race"}
              </button>
              <input
                type="range"
                min={0}
                max={ok.series.length - 1}
                value={t ?? ok.series.length - 1}
                onChange={(e) => (pause(), setT(Number(e.target.value)))}
                aria-label="Scrub through time"
              />
              {t != null && <button className="btn btn-quiet btn-sm" onClick={() => (pause(), setT(null))}>Show all</button>}
            </div>
            <p className="small muted" style={{ marginTop: 24 }}>{source}. {ok.buys} DCA buys of {fmtUsd(amount / ok.buys)}. Past prices don't predict future ones.</p>
          </Panel>

          <div className="grid grid-main">
            <Panel tour="bt-metrics" title="Metrics" flush>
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
            <Panel tour="bt-verdict" title="Verdict">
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
