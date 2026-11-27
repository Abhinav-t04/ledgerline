"use client";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { PageHead, Panel } from "@/components/ui";
import { METHOD_LABEL } from "@/lib/fifo";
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

export default function SettingsPage() {
  const { settings, setSettings, encrypted, enableVault, changePassphrase, disableVault, lockNow } = useLedger();
  const [done, setDone] = useState("");
  const [changing, setChanging] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);

  return (
    <div className="stack-lg">
      <PageHead title="Settings" sub="How gains are calculated, which country's rules apply, and how your data is protected." />

      <Panel title="Calculation" flush>
        <div className="setting">
          <div>
            <b>Cost-basis method</b>
            <p>Which purchase a sale is matched against. Changing it recalculates everything instantly; nothing is lost.</p>
          </div>
          <select className="select" style={{ width: "auto" }} value={settings.method} onChange={(e) => setSettings({ method: e.target.value as CostMethod })} aria-label="Cost-basis method">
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
          <div className="seg" role="group" aria-label="Tax rules">
            <button type="button" aria-pressed={settings.region === "standard"} onClick={() => setSettings({ region: "standard" })}>Standard</button>
            <button type="button" aria-pressed={settings.region === "india"} onClick={() => setSettings({ region: "india" })}>India</button>
          </div>
        </div>
        <div className="setting">
          <div>
            <b>Display currency</b>
            <p>{settings.region === "india" ? "India rules always use INR." : "INR uses European Central Bank reference rates on each transaction's date."}</p>
          </div>
          <div className="seg" role="group" aria-label="Display currency">
            {(["USD", "INR"] as const).map((c) => (
              <button key={c} type="button" disabled={settings.region === "india"} aria-pressed={(settings.region === "india" ? "INR" : settings.currency) === c} onClick={() => setSettings({ currency: c })}>
                {c}
              </button>
            ))}
          </div>
        </div>
      </Panel>

      <Panel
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
              <select className="select" style={{ width: "auto" }} value={settings.autoLockMinutes} onChange={(e) => setSettings({ autoLockMinutes: Number(e.target.value) })} aria-label="Auto-lock">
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
      {done && (
        <div className="notice notice-ok" role="status">
          <Icon name="check" size={16} />
          {done}
        </div>
      )}

      <Panel title="What leaves your device">
        <ul className="small" style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
          <li>Coin names (e.g. BTC) for live prices, and coin + date for missing prices, sent to this app&apos;s server, which asks CoinGecko.</li>
          <li>A wallet address you look up, sent to Etherscan through this app&apos;s server.</li>
          <li>Date ranges for INR exchange rates (European Central Bank data via Frankfurter).</li>
          <li>Never your trades, amounts, CSV files or passphrase. CSV files are read in the browser.</li>
        </ul>
      </Panel>
    </div>
  );
}
