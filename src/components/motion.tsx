"use client";
import { animate, MotionConfig, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { useIntroSeen } from "@/lib/intro";

/**
 * Motion foundation. Durations and easings mirror Kern's tokens (fast 120ms, base 200ms, slow 320ms, page 480ms).
 * Only transform and opacity animate (GPU-friendly). "Reduce motion" in the OS turns movement off app-wide.
 */
export const EASE = [0.2, 0, 0, 1] as const; // --ease-standard
export const EASE_ENTER = [0, 0, 0, 1] as const; // --ease-enter
export const DUR = { fast: 0.12, base: 0.2, slow: 0.32, page: 0.48 };

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: DUR.base, ease: EASE }}>
      {children}
    </MotionConfig>
  );
}

/** Content entering a page: fade and lift, children staggered */
export function Stagger({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div className={className} initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05, delayChildren: delay } } }}>
      {children}
    </motion.div>
  );
}

export const item = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: DUR.slow, ease: EASE_ENTER } },
};

/**
 * Rolling number: animates from the previous value to the new one and writes text directly
 * (no React re-render per frame). Screen readers get the final value only.
 */
export function Ticker({ value, format, className }: { value: number | undefined; format: (n: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef<number | null>(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { once: true });
  const seen = useIntroSeen();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (value == null || !Number.isFinite(value)) {
      el.textContent = "–";
      from.current = null;
      return;
    }
    // First paint of a page after the opening animation has played: show the number, do not count up from zero
    const start = from.current ?? (inView && !seen ? 0 : value);
    from.current = value;
    if (reduce || start === value || !inView) {
      el.textContent = format(value);
      return;
    }
    const controls = animate(start, value, {
      duration: Math.min(0.9, 0.35 + Math.log10(1 + Math.abs(value - start)) * 0.08),
      ease: EASE,
      onUpdate: (v) => {
        el.textContent = format(v);
      },
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, inView, reduce]);

  return (
    <span className={className}>
      <span ref={ref} aria-hidden>
        {value == null ? "–" : format(value)}
      </span>
      <span className="sr-only">{value == null ? "not available" : format(value)}</span>
    </span>
  );
}

export function Skeleton({ width = "60%", height = 30 }: { width?: number | string; height?: number }) {
  return <span className="skeleton" style={{ width, height }} aria-hidden />;
}
