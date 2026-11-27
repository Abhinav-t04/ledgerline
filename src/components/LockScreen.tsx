"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { useLedger } from "@/lib/store";

export function LockScreen() {
  const { unlock, eraseVault, failures } = useLedger();
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0);
  const [confirmErase, setConfirmErase] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setInterval(() => setWait((w) => Math.max(0, w - 1000)), 1000);
    return () => clearInterval(t);
  }, [wait]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pass || busy || wait > 0) return;
    setBusy(true);
    setError("");
    const r = await unlock(pass);
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      setWait(r.waitMs);
      setPass("");
      input.current?.focus();
    }
  };

  return (
    <div className="lock">
      <form className="lock-card panel rise" onSubmit={submit} aria-labelledby="lock-title">
        <span className="brand-tile kern-cut" style={{ width: 44, height: 44 }}>
          <Icon name="lock" size={22} />
        </span>
        <h1 id="lock-title" style={{ font: "600 30px/36px var(--font-display)" }}>Ledger locked</h1>
        <p className="muted">Your data is encrypted on this device. Enter your passphrase to open it.</p>
        <label className="field">
          <span className="label">Passphrase</span>
          <input ref={input} className="input" type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} aria-invalid={!!error} aria-describedby={error ? "lock-err" : undefined} />
        </label>
        {error && (
          <div id="lock-err" className="notice notice-danger" role="alert">
            <Icon name="close" size={16} />
            {wait > 0 ? `${error.replace(/Wait \d+s\./, "")} Try again in ${Math.ceil(wait / 1000)}s.` : error}
          </div>
        )}
        <button className="btn btn-primary kern-cut" disabled={!pass || busy || wait > 0}>
          <Icon name="key" size={16} /> {busy ? "Unlocking…" : "Unlock"}
        </button>
        {failures >= 3 && !confirmErase && (
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => setConfirmErase(true)}>
            Forgot passphrase?
          </button>
        )}
        {confirmErase && (
          <div className="notice notice-warn" role="alert">
            <Icon name="shield" size={16} />
            <div>
              Without the passphrase the data can't be recovered, by design. You can erase it and start again (re-import your CSVs).
              <div className="actions" style={{ marginTop: 8 }}>
                <button type="button" className="btn btn-ghost btn-sm" style={{ color: "var(--danger)" }} onClick={eraseVault}>
                  Erase and start over
                </button>
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => setConfirmErase(false)}>
                  Keep trying
                </button>
              </div>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
