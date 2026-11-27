"use client";
import { motion } from "motion/react";
import { useId } from "react";
import { DUR, EASE } from "./motion";

/** Segmented control with a sliding selection indicator (shared layout animation). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  size = "md",
}: {
  options: { value: T; label: string; title?: string; disabled?: boolean }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  size?: "sm" | "md";
}) {
  const id = useId();
  return (
    <div className={`seg seg-${size}`} role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-pressed={on}
            title={o.title}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => {
              const i = options.findIndex((x) => x.value === value);
              const next = e.key === "ArrowRight" ? options[(i + 1) % options.length] : e.key === "ArrowLeft" ? options[(i - 1 + options.length) % options.length] : null;
              if (next && !next.disabled) (e.preventDefault(), onChange(next.value));
            }}
          >
            {on && <motion.span layoutId={`seg-${id}`} className="seg-indicator" transition={{ duration: DUR.base, ease: EASE }} />}
            <span className="seg-label">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
