"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { Segmented } from "@/components/Segmented";
import { useToast } from "@/components/Toaster";
import { PageHead, Panel } from "@/components/ui";
import { METHOD_LABEL } from "@/lib/fifo";
import { makeBackup, parseBackup } from "@/lib/backup";
import { useLedger } from "@/lib/store";
import type { CostMethod } from "@/lib/types";
import { MIN_PASSPHRASE, passphraseStrength } from "@/lib/vault";

function PassphraseForm({ cta, onSubmit }: { cta: string; onSubmit: (p: string) => Promise<void> }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const s = passphraseStrength(a);
  const color = s.label === "strong" ? "var(--success)" : s.label === "fair" ? "var(--warning)" : "var(--danger)";
  const ready = a.length >= MIN_PASSPHRASE && a === b && !busy;
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!ready) return;
        setBusy(true);
        setErr("");
        try {
          await onSubmit(a);
          setA("");
          setB("");
        } catch (x) {
          setErr((x as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="form-row">
        <label className="field" style={{ flex: "1 1 220px" }}>
          <span className="label">Passphrase</span>
          <input className="input" type="password" autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} />
        </label>
        <label className="field" style={{ flex: "1 1 220px" }}>
          <span className="label">Repeat it</span>
          <input className="input" type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} aria-invalid={!!b && a !== b} />
        </label>
      </div>
      <div className="stack" style={{ gap: 6 }}>
        <div className="meter-bar" aria-hidden>
          <i style={{ width: `${Math.min(100, (s.bits / 90) * 100)}%`, background: color }} />
        </div>
        <span className="small muted">
          {a ? `Strength: ${s.label}.` : `At least ${MIN_PASSPHRASE} characters.`} {b && a !== b ? "The two don't match." : ""} A few unrelated words is easier to remember and stronger than a short password.
        </span>
      </div>
      {err && (
        <div className="notice notice-danger" role="alert">
          <Icon name="close" size={16} />
          {err}
        </div>
      )}
      <div>
        <button className="btn btn-primary kern-cut" disabled={!ready}>
          <Icon name="lock" size={16} /> {busy ? "Encrypting…" : cta}
        </button>
      </div>
    </form>
  );
}


type Status = { wallet: { provider: "etherscan" | "blockscout"; etherscanKey: boolean }; prices: { coingeckoKey: boolean }; fx: { provider: string }; version: string };
type Probe = { state: "idle" | "running" | "ok" | "fail"; text: string };

function DataSources() {
  const [status, setStatus] = useState<Status | null>(null);
  const [probes, setProbes] = useState<Record<string, Probe>>({});
  useEffect(() => {
    fetch("/api/status").then((r) => r.json()).then(setStatus).catch(() => setStatus(null));
  }, []);
  const run = async (id: string, url: string, check: (j: any) => string) => {
    setProbes((p) => ({ ...p, [id]: { state: "running", text: "Testing…" } }));
    const t0 = performance.now();
    try {
      const res = await fetch(url);
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? `HTTP ${res.status}`);
      setProbes((p) => ({ ...p, [id]: { state: "ok", text: `${check(j)} (${Math.round(performance.now() - t0)} ms)` } }));
    } catch (e) {
      setProbes((p) => ({ ...p, [id]: { state: "fail", text: (e as Error).message } }));
    }
  };
  const today = new Date().toISOString().slice(0, 10);
  const rows = [
    {
      id: "wallet",
      name: "Wallet data",
      detail: status ? (status.wallet.provider === "etherscan" ? "Etherscan (your key is set)" : "Blockscout public API (no key needed)") : "…",
      url: "/api/wallet?address=0x4EA88fa76848a8BBAB72613d4171df1eBcf68399",
      check: (j: any) => `Read the Protocol Guild wallet: ${j.wallet.transfers.length} transfers`,
    },
    {
      id: "prices",
      name: "Prices",
      detail: status ? (status.prices.coingeckoKey ? "CoinGecko (demo key set)" : "CoinGecko public API (rate-limited, no key)") : "…",
      url: "/api/spot?tickers=BTC,ETH",
      check: (j: any) => `${j.source === "live" ? "Live" : "Offline snapshot (CoinGecko unreachable)"}: BTC ${Math.round(j.prices?.BTC ?? 0).toLocaleString()} USD`,
    },
    {
      id: "fx",
      name: "INR exchange rates",
      detail: status?.fx.provider ?? "…",
      url: `/api/fx?from=2025-04-01&to=${today}`,
      check: (j: any) => `${j.source === "live" ? "Live" : "Offline snapshot"}: ${(j.rates ?? []).length} daily rates`,
    },
  ];
  return (
    <Panel tour="sources" title="Data sources" right={status ? <span className="badge badge-up">Live data on</span> : undefined} flush>
      {rows.map((r) => {
        const pr = probes[r.id];
        return (
          <div className="setting" key={r.id}>
            <div>
              <b>{r.name}</b>
              <p>{r.detail}</p>
              {pr && pr.state !== "idle" && (
                <p role="status" style={{ color: pr.state === "ok" ? "var(--success)" : pr.state === "fail" ? "var(--danger)" : undefined }}>
                  {pr.state === "ok" ? "✓ " : pr.state === "fail" ? "✕ " : ""}{pr.text}
                </p>
              )}
            </div>
            <button className="btn btn-ghost btn-sm" data-tour="test-conn" disabled={pr?.state === "running"} onClick={() => run(r.id, r.url, r.check)}>
              <Icon name="bolt" size={14} /> Test connection
            </button>
          </div>
        );
      })}
      <div className="setting" style={{ display: "block" }}>
        <b>Add your own keys (optional)</b>
        <p>
          Keys live on the server in <span className="mono">.env.local</span>, never in the browser. Copy <span className="mono">.env.example</span> to <span className="mono">.env.local</span>, paste a free Etherscan key and/or a CoinGecko demo key, and restart. Without keys everything above still works through public APIs.
        </p>
      </div>
    </Panel>
  );
}

function YourData() {
  const { txs, batches, settings, setSettings, restore, clear, snapshot } = useLedger();
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [confirmErase, setConfirmErase] = useState(false);
  const [err, setErr] = useState("");

  const download = () => {
    const blob = new Blob([makeBackup(txs, batches, settings)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ledgerline-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast({ tone: "ok", text: `Backup saved (${txs.length} transactions).` });
  };
  const onFile = async (f: File | undefined) => {
    setErr("");
    if (!f) return;
    const r = parseBackup(await f.text());
    if (!r.ok) return setErr(r.error);
    const before = snapshot();
    restore({ txs: r.data.txs, batches: r.data.batches });
    setSettings(r.data.settings);
    toast({ tone: "ok", text: `Restored ${r.data.txs.length} transactions.`, action: { label: "Undo", run: () => restore(before) } });
  };
  return (
    <Panel tour="yourdata" title="Your data" flush>
      <div className="setting">
        <div>
          <b>Back up</b>
          <p>Saves your transactions and settings to one JSON file on your computer. Keep it somewhere safe: it is not encrypted.</p>
        </div>
        <button className="btn btn-ghost" data-tour="backup" onClick={download} disabled={!txs.length}><Icon name="download" size={16} /> Download backup</button>
      </div>
      <div className="setting">
        <div>
          <b>Restore</b>
          <p>Replaces what is here with a backup you saved earlier. The file is checked before anything changes, and you can undo.</p>
          {err && <p role="alert" style={{ color: "var(--danger)" }}>{err}</p>}
        </div>
        <>
          <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Backup file" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
          <button className="btn btn-ghost" data-tour="restore" onClick={() => file.current?.click()}><Icon name="upload" size={16} /> Choose backup file</button>
        </>
      </div>
      <div className="setting">
        <div>
          <b>Erase all transactions</b>
          <p>Removes every transaction from this browser. Settings stay. {txs.length} transactions are stored now.</p>
        </div>
        {confirmErase ? (
          <div className="actions">
            <button className="btn btn-ghost" style={{ color: "var(--danger)" }} onClick={() => { const before = snapshot(); clear(); setConfirmErase(false); toast({ tone: "ok", text: "All transactions erased.", action: { label: "Undo", run: () => restore(before) } }); }}>Erase {txs.length}</button>
            <button className="btn btn-quiet" onClick={() => setConfirmErase(false)}>Keep them</button>
          </div>
        ) : (
          <button className="btn btn-quiet" onClick={() => setConfirmErase(true)} disabled={!txs.length}><Icon name="trash" size={16} /> Erase…</button>
        )}
      </div>
    </Panel>
  );
}

export default function SettingsPage() {
  const { settings, setSettings, encrypted, enableVault, changePassphrase, disableVault, lockNow } = useLedger();
  const toast = useToast();
  const setDone = (text: string) => toast({ tone: "ok", text });
  const save = (p: Partial<typeof settings>, text: string) => {
    setSettings(p);
    setDone(text);
  };
  const [changing, setChanging] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);

  return (
    <div className="stack-lg">
      <PageHead title="Settings" sub="How gains are calculated, which country's rules apply, and how your data is protected." />

      <Panel tour="calc" title="Calculation" flush>
        <div className="setting">
          <div>
            <b>Cost-basis method</b>
            <p>Which purchase a sale is matched against. Changing it recalculates everything instantly; nothing is lost.</p>
          </div>
          <select className="select" style={{ width: "auto" }} value={settings.method} onChange={(e) => save({ method: e.target.value as CostMethod }, `Cost basis is now ${METHOD_LABEL[e.target.value as CostMethod]}. Everything recalculated.`)} aria-label="Cost-basis method">
            {(Object.keys(METHOD_LABEL) as CostMethod[]).map((m) => (
              <option key={m} value={m}>{METHOD_LABEL[m]}</option>
            ))}
          </select>
        </div>
        <div className="setting">
          <div>
            <b>Tax rules</b>
            <p>India adds a VDA tax panel (s.115BBH: 30%, no loss set-off, losses as nil), a TDS estimate and a Schedule VDA export, and shows amounts in INR.</p>
          </div>
          <Segmented label="Tax rules" value={settings.region} onChange={(r) => save({ region: r }, r === "india" ? "India tax rules on. Amounts show in INR." : "Standard rules on.")} options={[{ value: "standard", label: "Standard" }, { value: "india", label: "India" }]} />
        </div>
        <div className="setting">
          <div>
            <b>Display currency</b>
            <p>{settings.region === "india" ? "India rules always use INR." : "INR uses European Central Bank reference rates on each transaction's date."}</p>
          </div>
          <Segmented
            label="Display currency"
            value={settings.region === "india" ? "INR" : settings.currency}
            onChange={(c) => save({ currency: c }, `Showing amounts in ${c}.`)}
            options={(["USD", "INR"] as const).map((c) => ({ value: c, label: c, disabled: settings.region === "india" }))}
          />
        </div>
      </Panel>

      <Panel
        tour="security"
        title="Security"
        right={encrypted ? <span className="badge badge-up"><Icon name="lock" size={12} /> Encrypted</span> : <span className="badge badge-warn">Not encrypted</span>}
        flush
      >
        {!encrypted ? (
          <div className="setting" style={{ display: "block" }}>
            <b>Encrypt your ledger on this device</b>
            <p style={{ marginBottom: 16 }}>
              Your trades are stored in this browser. Turn on the vault and they&apos;re encrypted with a key made from your passphrase (AES-256-GCM, PBKDF2 with 600,000 rounds). The passphrase is never stored or sent anywhere. If you forget it, the data can&apos;t be recovered.
            </p>
            <PassphraseForm
              cta="Turn on encryption"
              onSubmit={async (p) => {
                await enableVault(p);
                setDone("Encryption is on. Your ledger is now stored encrypted.");
              }}
            />
          </div>
        ) : (
          <>
            <div className="setting">
              <div>
                <b>Lock automatically</b>
                <p>After this long without activity, the ledger is cleared from memory and needs the passphrase again.</p>
              </div>
              <select className="select" style={{ width: "auto" }} value={settings.autoLockMinutes} onChange={(e) => save({ autoLockMinutes: Number(e.target.value) }, Number(e.target.value) ? `Locks after ${e.target.value} idle minutes.` : "Auto-lock is off.")} aria-label="Auto-lock">
                {[5, 15, 30, 60, 0].map((m) => (
                  <option key={m} value={m}>{m ? `${m} minutes` : "Never"}</option>
                ))}
              </select>
            </div>
            <div className="setting">
              <div>
                <b>Lock now</b>
                <p>Clears your data from memory right away.</p>
              </div>
              <button className="btn btn-ghost" onClick={lockNow}><Icon name="lock" size={16} /> Lock</button>
            </div>
            <div className="setting" style={{ display: "block" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
                <div>
                  <b>Change passphrase</b>
                  <p>Re-encrypts everything with a new key.</p>
                </div>
                {!changing && <button className="btn btn-ghost" onClick={() => setChanging(true)}>Change</button>}
              </div>
              {changing && (
                <div style={{ marginTop: 16 }}>
                  <PassphraseForm
                    cta="Re-encrypt with new passphrase"
                    onSubmit={async (p) => {
                      await changePassphrase(p);
                      setChanging(false);
                      setDone("Passphrase changed.");
                    }}
                  />
                </div>
              )}
            </div>
            <div className="setting">
              <div>
                <b>Turn off encryption</b>
                <p>Stores the ledger unencrypted in this browser again.</p>
              </div>
              {confirmOff ? (
                <div className="actions">
                  <button className="btn btn-ghost" style={{ color: "var(--danger)" }} onClick={async () => { await disableVault(); setConfirmOff(false); setDone("Encryption is off."); }}>
                    Turn off
                  </button>
                  <button className="btn btn-quiet" onClick={() => setConfirmOff(false)}>Keep it on</button>
                </div>
              ) : (
                <button className="btn btn-quiet" onClick={() => setConfirmOff(true)}>Turn off…</button>
              )}
            </div>
          </>
        )}
      </Panel>

      <DataSources />

      <YourData />

      <Panel tour="leaves" title="What leaves your device">
        <ul className="small" style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
          <li>Coin names (e.g. BTC) for live prices, and coin + date for missing prices, sent to this app&apos;s server, which asks CoinGecko.</li>
          <li>A wallet address you look up, sent to Blockscout (or Etherscan if you add a key) through this app&apos;s server.</li>
          <li>Date ranges for INR exchange rates (European Central Bank data via Frankfurter).</li>
          <li>Never your trades, amounts, CSV files or passphrase. CSV files are read in the browser.</li>
        </ul>
      </Panel>
    </div>
  );
}
