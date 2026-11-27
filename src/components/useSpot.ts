"use client";
import { useEffect, useState } from "react";

/** Current USD prices for the given tickers, via /api/spot (live CoinGecko, snapshot fallback). */
export function useSpot(tickers: string[]) {
  const key = [...new Set(tickers)].sort().join(",");
  const [state, setState] = useState<{ prices: Record<string, number>; source: string; loading: boolean }>({ prices: {}, source: "", loading: false });
  useEffect(() => {
    if (!key) return setState({ prices: {}, source: "", loading: false });
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    fetch(`/api/spot?tickers=${key}`)
      .then((r) => r.json())
      .then((j) => alive && setState({ prices: j.prices ?? {}, source: j.source ?? "", loading: false }))
      .catch(() => alive && setState({ prices: {}, source: "error", loading: false }));
    return () => {
      alive = false;
    };
  }, [key]);
  return state;
}
