"use client";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { COINGECKO_IDS } from "@/lib/coins";
import { EASE } from "./motion";

type Series = [string, number][];
const cache = new Map<string, Promise<Series | null>>();

function history(coinId: string): Promise<Series | null> {
  let p = cache.get(coinId);
  if (!p) {
    p = fetch(`/api/prices?coin=${coinId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => (j?.prices as Series) ?? null)
      .catch(() => null);
    cache.set(coinId, p);
  }
  return p;
}

/** 90-day price line for a holding, drawn in on first view. Trend colour plus an arrow label. */
export function Sparkline({ asset, days = 90 }: { asset: string; days?: number }) {
  const [pts, setPts] = useState<number[] | null>(null);
  useEffect(() => {
    const id = COINGECKO_IDS[asset];
    if (!id) return;
    let alive = true;
    history(id).then((s) => alive && s && setPts(s.slice(-days).map(([, p]) => p)));
    return () => {
      alive = false;
    };
  }, [asset, days]);

  if (!COINGECKO_IDS[asset]) return <span className="muted small">–</span>;
  if (!pts || pts.length < 2) return <span className="skeleton" style={{ width: 96, height: 24 }} aria-hidden />;
  const W = 96, H = 24;
  const min = Math.min(...pts), max = Math.max(...pts);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${((i / (pts.length - 1)) * W).toFixed(1)},${(H - 2 - ((p - min) / (max - min || 1)) * (H - 4)).toFixed(1)}`).join(" ");
  const change = (pts.at(-1)! / pts[0] - 1) * 100;
  const up = change >= 0;
  return (
    <span className="spark" title={`${days}-day change ${change.toFixed(1)}%`}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
        <motion.path d={d} className={up ? "spark-up" : "spark-down"} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: EASE }} />
      </svg>
      <span className={`small mono ${up ? "up" : "down"}`}>
        {up ? "↑" : "↓"}
        {Math.abs(change).toFixed(1)}%
      </span>
    </span>
  );
}
