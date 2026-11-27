"use client";
import { Area, AreaChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmtDate, fmtSignedMoney, fmtUsd } from "@/lib/format";
import type { Currency } from "@/lib/fx";
import { useReducedMotion } from "motion/react";
import { useChartColors } from "./useChartColors";

const axis = (c: string) => ({ stroke: c, fontSize: 12, tickLine: false, axisLine: false, fontFamily: "var(--font-mono)" });
const shortDate = (d: string | number) => new Date(d).toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" });
const compactMoney = (sym: string) => (v: number) => {
  const a = Math.abs(v);
  const body = a >= 1e7 && sym === "₹" ? `${sym}${(a / 1e7).toFixed(1)}Cr` : a >= 1e5 && sym === "₹" ? `${sym}${(a / 1e5).toFixed(1)}L` : a >= 1000 ? `${sym}${(a / 1000).toFixed(a >= 10_000 ? 0 : 1)}k` : `${sym}${Math.round(a)}`;
  return v < 0 ? `−${body}` : body;
};
const compactUsd = compactMoney("$");
const timeAxis = { dataKey: "t", type: "number" as const, scale: "time" as const, domain: ["dataMin", "dataMax"] as [string, string] };

export function RealizedChart({ data, currency = "USD" }: { data: { date: string; cumulative: number }[]; currency?: Currency }) {
  const c = useChartColors();
  const reduce = useReducedMotion();
  // Start from zero so the first step is visible
  const series = (data.length ? [{ date: data[0].date, cumulative: 0 }, ...data] : []).map((d) => ({ ...d, t: Date.parse(d.date) }));
  // Carry the line to today so the last step is visible
  if (series.length) series.push({ ...series.at(-1)!, t: Math.max(Date.now(), series.at(-1)!.t + 86_400_000) });
  return (
    <div className="chart" role="img" aria-label="Cumulative realized gain over time">
      <ResponsiveContainer>
        <AreaChart data={series} margin={{ top: 8, right: 20, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="rg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={c["--series-1"]} stopOpacity={0.22} />
              <stop offset="100%" stopColor={c["--series-1"]} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={c["--line"]} vertical={false} />
          <XAxis {...timeAxis} tickFormatter={shortDate} {...axis(c["--text-secondary"])} minTickGap={56} />
          <YAxis tickFormatter={compactMoney(currency === "INR" ? "₹" : "$")} {...axis(c["--text-secondary"])} width={64} />
          <ReferenceLine y={0} stroke={c["--text-secondary"]} strokeOpacity={0.5} />
          <Tooltip
            cursor={{ stroke: c["--text-secondary"], strokeDasharray: "3 3" }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <div className="tip">
                  <div className="muted">{fmtDate(new Date(payload[0].payload.t).toISOString())}</div>
                  <div className="mono">{fmtSignedMoney(Number(payload[0].value), currency)} realized</div>
                </div>
              ) : null
            }
          />
          <Area type="stepAfter" dataKey="cumulative" stroke={c["--series-1"]} strokeWidth={2} fill="url(#rg)" activeDot={{ r: 4, stroke: c["--bg-surface"], strokeWidth: 2 }} isAnimationActive={!reduce} animationDuration={700} animationEasing="ease-out" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

type BtPoint = { date: string; dca: number; lump: number; dcaInvested: number };

/** `data` may be a growing slice during playback; `full` fixes the axes so the lines draw across a stable frame. */
export function BacktestChart({ data, full }: { data: BtPoint[]; full?: BtPoint[] }) {
  const c = useChartColors();
  const all = full ?? data;
  const xDomain: [number, number] = [Date.parse(all[0].date), Date.parse(all.at(-1)!.date)];
  const yMax = Math.max(...all.map((p) => Math.max(p.dca, p.lump, p.dcaInvested)));
  return (
    <div className="chart" style={{ height: 340 }} role="img" aria-label="Portfolio value over time, DCA versus lump sum">
      <ResponsiveContainer>
        <LineChart data={data.map((d) => ({ ...d, t: Date.parse(d.date) }))} margin={{ top: 8, right: 20, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={c["--line"]} vertical={false} />
          <XAxis {...timeAxis} domain={xDomain} tickFormatter={shortDate} {...axis(c["--text-secondary"])} minTickGap={48} />
          <YAxis tickFormatter={compactUsd} {...axis(c["--text-secondary"])} width={56} domain={[0, Math.ceil(yMax * 1.05)]} />
          <Tooltip
            cursor={{ stroke: c["--text-secondary"], strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as { date: string; dca: number; lump: number; dcaInvested: number };
              return (
                <div className="tip">
                  <div className="muted">{fmtDate(p.date)}</div>
                  <div className="row"><span><i style={{ display: "inline-block", width: 10, height: 2, background: c["--series-1"], marginRight: 6, verticalAlign: "middle" }} />DCA</span><span className="mono">{fmtUsd(p.dca)}</span></div>
                  <div className="row"><span><i style={{ display: "inline-block", width: 10, height: 2, background: c["--series-2"], marginRight: 6, verticalAlign: "middle" }} />Lump sum</span><span className="mono">{fmtUsd(p.lump)}</span></div>
                  <div className="row muted"><span>DCA invested</span><span className="mono">{fmtUsd(p.dcaInvested)}</span></div>
                </div>
              );
            }}
          />
          <Line dataKey="lump" stroke={c["--series-2"]} strokeWidth={2} strokeDasharray="6 4" dot={false} activeDot={{ r: 4, stroke: c["--bg-surface"], strokeWidth: 2 }} isAnimationActive={false} />
          <Line dataKey="dca" stroke={c["--series-1"]} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: c["--bg-surface"], strokeWidth: 2 }} isAnimationActive={false} />
          <Line dataKey="dcaInvested" stroke={c["--text-secondary"]} strokeWidth={1} strokeOpacity={0.6} dot={false} activeDot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
