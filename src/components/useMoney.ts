"use client";
import { useCallback } from "react";
import { fmtMoney, fmtSignedMoney } from "@/lib/format";
import { rateOn } from "@/lib/fx";
import { useLedger } from "@/lib/store";

/** Convert and format USD amounts in the chosen display currency, at the rate for a given date (default: latest). */
export function useMoney() {
  const { currency, rates } = useLedger();
  const conv = useCallback(
    (usd: number | undefined, date?: string) => {
      if (usd == null || currency === "USD") return usd;
      return usd * rateOn(rates, date ?? new Date().toISOString()).rate;
    },
    [currency, rates],
  );
  return {
    currency,
    conv,
    money: (usd: number | undefined, date?: string, compact = false) => fmtMoney(conv(usd, date), currency, compact),
    signed: (usd: number | undefined, date?: string) => fmtSignedMoney(conv(usd, date), currency),
  };
}
