"use client";
import { motion, useReducedMotion } from "motion/react";
import { EASE } from "./motion";

/**
 * First-screen illustration: three sources flow into one ledger and come out as answers.
 * Particles travel the paths on a loop; with reduced motion the picture is static.
 */
const SOURCES = [
  { y: 48, label: "Coinbase CSV", sub: "transaction report" },
  { y: 150, label: "Binance trades", sub: "spot history" },
  { y: 252, label: "Wallet 0x…", sub: "ETH + ERC-20" },
];
const OUTS = [
  { y: 70, label: "Realized gain", value: "+ / −" },
  { y: 150, label: "Schedule VDA", value: "per FY" },
  { y: 230, label: "Lot trail", value: "per sale" },
];

export function HeroFlow() {
  const reduce = useReducedMotion();
  const inPath = (y: number) => `M196,${y + 24} C270,${y + 24} 270,150 330,150`;
  const outPath = (y: number) => `M470,150 C530,150 530,${y + 20} 600,${y + 20}`;
  return (
    <svg className="heroflow" viewBox="0 0 800 320" role="img" aria-label="Exchange files and a wallet flow into one ledger, which produces gains, a Schedule VDA sheet and a lot trail">
      {SOURCES.map((s, i) => (
        <g key={s.label}>
          <path d={inPath(s.y)} className="hf-line" />
          {!reduce &&
            [0, 1].map((k) => (
              <circle key={k} r={3.5} className="hf-dot">
                <animateMotion dur="2.4s" begin={`${i * 0.5 + k * 1.2}s`} repeatCount="indefinite" path={inPath(s.y)} keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines="0.4 0 0.2 1" />
              </circle>
            ))}
          <motion.g initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, ease: EASE, delay: 0.1 * i }}>
            <rect x={10} y={s.y} width={186} height={48} className="hf-card" />
            <text x={24} y={s.y + 21} className="hf-title">{s.label}</text>
            <text x={24} y={s.y + 39} className="hf-sub">{s.sub}</text>
          </motion.g>
        </g>
      ))}
      <motion.g initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} style={{ transformOrigin: "400px 150px" }} transition={{ duration: 0.6, ease: EASE, delay: 0.35 }}>
        <path d="M330,92 H454 L470,108 V208 H330 Z" className="hf-ledger" />
        <text x={400} y={142} className="hf-ledger-title" textAnchor="middle">Ledger</text>
        <text x={400} y={170} className="hf-sub hf-on-accent" textAnchor="middle">4 methods</text>
        <text x={400} y={189} className="hf-sub hf-on-accent" textAnchor="middle">encrypted</text>
      </motion.g>
      {OUTS.map((o, i) => (
        <g key={o.label}>
          <path d={outPath(o.y)} className="hf-line" />
          {!reduce && (
            <circle r={3.5} className="hf-dot hf-dot-out">
              <animateMotion dur="2.4s" begin={`${1.2 + i * 0.5}s`} repeatCount="indefinite" path={outPath(o.y)} calcMode="spline" keyPoints="0;1" keyTimes="0;1" keySplines="0.4 0 0.2 1" />
            </circle>
          )}
          <motion.g initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, ease: EASE, delay: 0.55 + 0.1 * i }}>
            <rect x={600} y={o.y} width={190} height={40} className="hf-card hf-out" />
            <text x={612} y={o.y + 25} className="hf-title">{o.label}</text>
            <text x={778} y={o.y + 25} className="hf-value" textAnchor="end">{o.value}</text>
          </motion.g>
        </g>
      ))}
    </svg>
  );
}
