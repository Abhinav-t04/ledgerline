"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { computeLedger } from "./fifo";
import { FX_SNAPSHOT, mergeRates, type Currency, type RateTable } from "./fx";
import { sampleLedger } from "./sample";
import type { CostMethod, FifoResult, Tx } from "./types";
import { backoffMs, createKey, isVaultBlob, lock as lockVault, MIN_PASSPHRASE, unlock as unlockVault, type Unlocked, type VaultBlob } from "./vault";

const K = {
  txs: "ledgerline.v1.txs",
  batches: "ledgerline.v1.batches",
  settings: "ledgerline.v1.settings",
  vault: "ledgerline.v1.vault",
};

export interface Batch {
  id: string;
  label: string;
  source: Tx["source"];
  createdAt: string;
  count: number;
}

export interface Settings {
  method: CostMethod;
  region: "standard" | "india";
  currency: Currency;
  /** Minutes of inactivity before an encrypted vault locks; 0 = never */
  autoLockMinutes: number;
}

const DEFAULT_SETTINGS: Settings = { method: "fifo", region: "standard", currency: "USD", autoLockMinutes: 15 };

type Status = "loading" | "locked" | "ready";

interface Store {
  status: Status;
  encrypted: boolean;
  txs: Tx[];
  batches: Batch[];
  settings: Settings;
  fifo: FifoResult;
  rates: RateTable;
  ratesSource: "snapshot" | "live";
  /** Display currency (India mode always shows INR) */
  currency: Currency;
  setSettings: (p: Partial<Settings>) => void;
  add: (txs: Tx[], batch: { label: string; source: Tx["source"] }) => number;
  replaceTxs: (txs: Tx[]) => void;
  remove: (ids: string[]) => void;
  removeBatch: (id: string) => void;
  clear: () => void;
  loadSample: () => void;
  /** Current data, for undo */
  snapshot: () => { txs: Tx[]; batches: Batch[] };
  restore: (snap: { txs: Tx[]; batches: Batch[] }) => void;
  // Vault
  unlock: (passphrase: string) => Promise<{ ok: true } | { ok: false; error: string; waitMs: number }>;
  lockNow: () => void;
  enableVault: (passphrase: string) => Promise<void>;
  changePassphrase: (passphrase: string) => Promise<void>;
  disableVault: () => Promise<void>;
  eraseVault: () => void;
  failures: number;
}

const Ctx = createContext<Store | null>(null);

/** Same trade imported twice should not double count */
const fingerprint = (t: Tx) => [t.timestamp, t.type, t.asset, t.amount, t.priceUsd ?? "", t.ref ?? ""].join("|");

const get = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const set = (k: string, v: string | null) => {
  try {
    if (v == null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* storage full or blocked: keep in memory */
  }
};
const parse = <T,>(raw: string | null, fallback: T): T => {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

const uid = () => crypto.randomUUID().slice(0, 8);

export function LedgerProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [encrypted, setEncrypted] = useState(false);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);
  const [rates, setRates] = useState<RateTable>(FX_SNAPSHOT.rates);
  const [ratesSource, setRatesSource] = useState<"snapshot" | "live">("snapshot");
  const [failures, setFailures] = useState(0);
  const keyRef = useRef<Unlocked | null>(null);
  const lastFail = useRef(0);
  const dirty = useRef(false);

  // ---------- load ----------
  useEffect(() => {
    setSettingsState({ ...DEFAULT_SETTINGS, ...parse<Partial<Settings>>(get(K.settings), {}) });
    const vault = parse<unknown>(get(K.vault), null);
    if (isVaultBlob(vault)) {
      setEncrypted(true);
      setStatus("locked");
      return;
    }
    setTxs(parse<Tx[]>(get(K.txs), []));
    setBatches(parse<Batch[]>(get(K.batches), []));
    setStatus("ready");
  }, []);

  // ---------- save (plain or encrypted) ----------
  useEffect(() => {
    if (status !== "ready" || !dirty.current) return;
    const payload = JSON.stringify({ txs, batches });
    if (encrypted && keyRef.current) {
      let cancelled = false;
      lockVault(keyRef.current, payload).then((blob) => {
        if (!cancelled) set(K.vault, JSON.stringify(blob));
      });
      return () => {
        cancelled = true;
      };
    }
    if (!encrypted) {
      set(K.txs, JSON.stringify(txs));
      set(K.batches, JSON.stringify(batches));
    }
  }, [txs, batches, status, encrypted]);

  useEffect(() => {
    if (status !== "loading") set(K.settings, JSON.stringify(settings));
  }, [settings, status]);

  const mutate = useCallback((fn: () => void) => {
    dirty.current = true;
    fn();
  }, []);

  // ---------- lock / auto-lock ----------
  const lockNow = useCallback(() => {
    if (!encrypted) return;
    keyRef.current = null;
    setTxs([]);
    setBatches([]);
    dirty.current = false;
    setStatus("locked");
  }, [encrypted]);

  useEffect(() => {
    if (!encrypted || status !== "ready" || !settings.autoLockMinutes) return;
    let timer = setTimeout(lockNow, settings.autoLockMinutes * 60_000);
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(lockNow, settings.autoLockMinutes * 60_000);
    };
    const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [encrypted, status, settings.autoLockMinutes, lockNow]);

  const unlock = useCallback(
    async (passphrase: string) => {
      const wait = backoffMs(failures) - (Date.now() - lastFail.current);
      if (wait > 0) return { ok: false as const, error: `Too many tries. Wait ${Math.ceil(wait / 1000)}s.`, waitMs: wait };
      const blob = parse<VaultBlob | null>(get(K.vault), null);
      if (!isVaultBlob(blob)) return { ok: false as const, error: "No vault found on this device.", waitMs: 0 };
      try {
        const { unlocked, plaintext } = await unlockVault(blob, passphrase);
        const data = JSON.parse(plaintext) as { txs: Tx[]; batches: Batch[] };
        keyRef.current = unlocked;
        dirty.current = false;
        setTxs(data.txs ?? []);
        setBatches(data.batches ?? []);
        setFailures(0);
        setStatus("ready");
        return { ok: true as const };
      } catch (e) {
        lastFail.current = Date.now();
        const f = failures + 1;
        setFailures(f);
        return { ok: false as const, error: (e as Error).message, waitMs: backoffMs(f) };
      }
    },
    [failures],
  );

  const writeVault = async (u: Unlocked, t: Tx[], b: Batch[]) => set(K.vault, JSON.stringify(await lockVault(u, JSON.stringify({ txs: t, batches: b }))));

  const enableVault = useCallback(
    async (passphrase: string) => {
      if (passphrase.length < MIN_PASSPHRASE) throw new Error(`Use at least ${MIN_PASSPHRASE} characters.`);
      const u = await createKey(passphrase);
      await writeVault(u, txs, batches);
      keyRef.current = u;
      set(K.txs, null);
      set(K.batches, null);
      setEncrypted(true);
    },
    [txs, batches],
  );

  const changePassphrase = useCallback(
    async (passphrase: string) => {
      const u = await createKey(passphrase);
      await writeVault(u, txs, batches);
      keyRef.current = u;
    },
    [txs, batches],
  );

  const disableVault = useCallback(async () => {
    set(K.txs, JSON.stringify(txs));
    set(K.batches, JSON.stringify(batches));
    set(K.vault, null);
    keyRef.current = null;
    setEncrypted(false);
  }, [txs, batches]);

  const eraseVault = useCallback(() => {
    set(K.vault, null);
    set(K.txs, null);
    set(K.batches, null);
    keyRef.current = null;
    setEncrypted(false);
    setTxs([]);
    setBatches([]);
    setFailures(0);
    setStatus("ready");
  }, []);

  // ---------- data ----------
  const add = useCallback(
    (incoming: Tx[], meta: { label: string; source: Tx["source"] }) => {
      const seen = new Set(txs.map(fingerprint));
      const id = uid();
      const fresh = incoming
        .filter((t) => {
          const f = fingerprint(t);
          if (seen.has(f)) return false;
          seen.add(f);
          return true;
        })
        .map((t) => ({ ...t, batchId: id }));
      if (fresh.length)
        mutate(() => {
          setTxs([...txs, ...fresh]);
          setBatches([...batches, { id, label: meta.label.slice(0, 80), source: meta.source, createdAt: new Date().toISOString(), count: fresh.length }]);
        });
      return fresh.length;
    },
    [txs, batches, mutate],
  );

  const replaceTxs = useCallback((next: Tx[]) => mutate(() => setTxs(next)), [mutate]);

  const remove = useCallback(
    (ids: string[]) => {
      const s = new Set(ids);
      mutate(() => {
        const next = txs.filter((t) => !s.has(t.id));
        setTxs(next);
        setBatches(batches.map((b) => ({ ...b, count: next.filter((t) => t.batchId === b.id).length })).filter((b) => b.count > 0));
      });
    },
    [txs, batches, mutate],
  );

  const removeBatch = useCallback(
    (id: string) =>
      mutate(() => {
        setTxs(txs.filter((t) => t.batchId !== id));
        setBatches(batches.filter((b) => b.id !== id));
      }),
    [txs, batches, mutate],
  );

  const clear = useCallback(() => mutate(() => (setTxs([]), setBatches([]))), [mutate]);

  const loadSample = useCallback(() => {
    const keep = txs.filter((t) => t.source !== "sample");
    const id = uid();
    const sample = sampleLedger().map((t) => ({ ...t, batchId: id }));
    mutate(() => {
      setTxs([...keep, ...sample]);
      setBatches([...batches.filter((b) => b.source !== "sample"), { id, label: "Sample portfolio", source: "sample", createdAt: new Date().toISOString(), count: sample.length }]);
    });
  }, [txs, batches, mutate]);

  const snapshot = useCallback(() => ({ txs, batches }), [txs, batches]);
  const restore = useCallback((snap: { txs: Tx[]; batches: Batch[] }) => mutate(() => (setTxs(snap.txs), setBatches(snap.batches))), [mutate]);

  const setSettings = useCallback((p: Partial<Settings>) => setSettingsState((s) => ({ ...s, ...p })), []);

  const currency: Currency = settings.region === "india" ? "INR" : settings.currency;

  // ---------- exchange rates (only when INR is in use) ----------
  const firstDate = useMemo(() => txs.reduce((m, t) => (t.timestamp < m ? t.timestamp : m), "9999").slice(0, 10), [txs]);
  useEffect(() => {
    if (currency !== "INR" || status !== "ready" || firstDate === "9999") return;
    const today = new Date().toISOString().slice(0, 10);
    const from = firstDate < FX_SNAPSHOT.rates[0][0] ? firstDate : FX_SNAPSHOT.rates.at(-1)![0];
    if (from >= today) return;
    let alive = true;
    fetch(`/api/fx?from=${from}&to=${today}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!alive || !j?.rates) return;
        setRates((cur) => mergeRates(cur, j.rates));
        if (j.source === "live") setRatesSource("live");
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [currency, status, firstDate]);

  const fifo = useMemo(() => computeLedger(txs, { method: settings.method }), [txs, settings.method]);

  const value: Store = {
    status, encrypted, txs, batches, settings, fifo, rates, ratesSource, currency, setSettings,
    add, replaceTxs, remove, removeBatch, clear, loadSample, snapshot, restore,
    unlock, lockNow, enableVault, changePassphrase, disableVault, eraseVault, failures,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLedger() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLedger must be used inside LedgerProvider");
  return v;
}
