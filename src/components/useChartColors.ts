"use client";
import { useEffect, useState } from "react";

/** SVG presentation attributes can't read CSS variables, so resolve them once per theme. */
const VARS = ["--series-1", "--series-2", "--line", "--text-secondary", "--bg-surface", "--danger", "--success"] as const;
type Colors = Record<(typeof VARS)[number], string>;

const FALLBACK: Colors = {
  "--series-1": "#07A2AF", "--series-2": "#BE4282", "--line": "#D5D2CD", "--text-secondary": "#5B5851",
  "--bg-surface": "#FBFAF7", "--danger": "#AC2531", "--success": "#2D7226",
};

export function useChartColors(): Colors {
  const [c, setC] = useState<Colors>(FALLBACK);
  useEffect(() => {
    const read = () => {
      const s = getComputedStyle(document.documentElement);
      setC(Object.fromEntries(VARS.map((v) => [v, s.getPropertyValue(v).trim() || FALLBACK[v]])) as Colors);
    };
    read();
    const mq = matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", read);
    window.addEventListener("ledgerline:theme", read);
    return () => {
      mq.removeEventListener("change", read);
      window.removeEventListener("ledgerline:theme", read);
    };
  }, []);
  return c;
}
