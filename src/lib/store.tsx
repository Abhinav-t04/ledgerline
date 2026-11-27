"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { computeFifo } from "./fifo";
import { sampleLedger } from "./sample";
import type { FifoResult, Tx } from "./types";

const KEY = "ledgerline.v1.txs";

interface Store {
  txs: Tx[];
  ready: boolean;
  fifo: FifoResult;
  add: (txs: Tx[]) => number;
  remove: (ids: string[]) => void;
  clear: () => void;
  loadSample: () => void;
}

const Ctx = createContext<Store | null>(null);

/** Same trade imported twice should not double count */
const fingerprint = (t: Tx) => [t.timestamp, t.type, t.asset, t.amount, t.priceUsd ?? "", t.ref ?? ""].join("|");

function read(): Tx[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Tx[]) : [];
  } catch {
    return [];
  }
}

export function LedgerProvider({ children }: { children: ReactNode }) {
  const [txs, setTxs] = useState<Tx[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setTxs(read());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(txs));
    } catch {
      /* storage full or blocked: keep in memory */
    }
  }, [txs, ready]);

  const add = useCallback(
    (incoming: Tx[]) => {
      const seen = new Set(txs.map(fingerprint));
      const fresh = incoming.filter((t) => {
        const f = fingerprint(t);
        if (seen.has(f)) return false;
        seen.add(f);
        return true;
      });
      if (fresh.length) setTxs([...txs, ...fresh]);
      return fresh.length;
    },
    [txs],
  );

  const remove = useCallback((ids: string[]) => {
    const s = new Set(ids);
    setTxs((cur) => cur.filter((t) => !s.has(t.id)));
  }, []);

  const clear = useCallback(() => setTxs([]), []);
  const loadSample = useCallback(() => setTxs((cur) => [...cur.filter((t) => t.source !== "sample"), ...sampleLedger()]), []);

  const fifo = useMemo(() => computeFifo(txs), [txs]);

  return <Ctx.Provider value={{ txs, ready, fifo, add, remove, clear, loadSample }}>{children}</Ctx.Provider>;
}

export function useLedger() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLedger must be used inside LedgerProvider");
  return v;
}
