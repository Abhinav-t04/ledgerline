"use client";
import { motion } from "motion/react";
import { fmtAmt, fmtDate } from "@/lib/format";
import type { Disposal } from "@/lib/types";
import { EASE } from "./motion";

/**
 * How a sale was made up: each lot on the left flows into the sale on the right.
 * Ribbon thickness = units; colour = that lot's gain (green) or loss (red), with a +/− label so colour isn't the only cue.
 */
export function LotFlow({ d, money }: { d: Disposal; money: (usd: number, date?: string) => string }) {
  const W = 680;
  const GAP = 10;
  const n = d.matches.length;
  const H = Math.max(110, n * 46);
  const usable = H - GAP * (n - 1);
  const heights = d.matches.map((m) => Math.max(14, (m.amount / d.amount) * usable));
  const scale = usable / heights.reduce((s, h) => s + h, 0);
  const hs = heights.map((h) => h * scale);
  const leftY: number[] = [];
  hs.reduce((y, h) => (leftY.push(y), y + h + GAP), 0);
  // Right side: the same thicknesses, packed without gaps, centred
  const total = hs.reduce((s, h) => s + h, 0);
  const rightTop = (H - total) / 2;
  const rightY: number[] = [];
  hs.reduce((y, h) => (rightY.push(y), y + h), rightTop);

  const L = 190; // left bars end
  const R = W - 190; // right bar starts
  const ribbon = (i: number) => {
    const a0 = leftY[i], a1 = leftY[i] + hs[i], b0 = rightY[i], b1 = rightY[i] + hs[i];
    const c = (L + R) / 2;
    return `M${L},${a0} C${c},${a0} ${c},${b0} ${R},${b0} L${R},${b1} C${c},${b1} ${c},${a1} ${L},${a1} Z`;
  };

  return (
    <svg className="lotflow" viewBox={`0 0 ${W} ${H + 8}`} role="img" aria-label={`${n} lot${n > 1 ? "s" : ""} flowing into the sale of ${fmtAmt(d.amount)} ${d.asset}`}>
      {d.matches.map((m, i) => {
        const tone = m.gain >= 0 ? "gain" : "loss";
        return (
          <g key={i}>
            <motion.path
              d={ribbon(i)}
              className={`ribbon ribbon-${tone}`}
              initial={{ opacity: 0, scaleX: 0.3 }}
              animate={{ opacity: 1, scaleX: 1 }}
              style={{ transformOrigin: `${L}px 0px` }}
              transition={{ duration: 0.55, ease: EASE, delay: 0.08 * i }}
            />
            <motion.rect x={L - 8} y={leftY[i]} width={8} height={hs[i]} className="lot-bar" initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, delay: 0.06 * i }} />
            <text x={L - 16} y={leftY[i] + hs[i] / 2 - 4} className="flow-label" textAnchor="end">
              {m.lotTxId === "unmatched" ? "No matching buy" : fmtDate(m.acquiredAt)}
            </text>
            <text x={L - 16} y={leftY[i] + hs[i] / 2 + 12} className="flow-sub" textAnchor="end">
              {fmtAmt(m.amount)} @ {money(m.amount ? m.cost / m.amount : 0, m.acquiredAt)}
            </text>
            <motion.text x={(L + R) / 2} y={(leftY[i] + rightY[i] + hs[i]) / 2 + 4} className={`flow-gain flow-${tone}`} textAnchor="middle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 + 0.08 * i }}>
              {m.gain >= 0 ? "+" : "−"}
              {money(Math.abs(m.gain), d.disposedAt)}
            </motion.text>
          </g>
        );
      })}
      <motion.rect x={R} y={rightTop} width={10} height={total} className="sale-bar" initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, delay: 0.2 }} />
      <text x={R + 20} y={H / 2 - 4} className="flow-label">Sold {fmtAmt(d.amount)} {d.asset}</text>
      <text x={R + 20} y={H / 2 + 12} className="flow-sub">{fmtDate(d.disposedAt)} @ {money(d.priceUsd, d.disposedAt)}</text>
    </svg>
  );
}
