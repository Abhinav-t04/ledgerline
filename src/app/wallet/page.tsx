"use client";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/Toaster";
import { Asset, PageHead, Panel, Stat } from "@/components/ui";
import { useSpot } from "@/components/useSpot";
import { fmtAmt, fmtDate, fmtUsd } from "@/lib/format";
import { useLedger } from "@/lib/store";
import { STABLES } from "@/lib/csv";
import { walletToTxs, type WalletSummary } from "@/lib/wallet";

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export default function WalletPage() {
  const { add, snapshot, restore } = useLedger();
  const toast = useToast();
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<{ source: string; wallet: WalletSummary } | null>(null);
  const [added, setAdded] = useState<number | null>(null);
  const spot = useSpot(data ? ["ETH"] : []);

  const lookup = async (addr: string) => {
    setLoading(true);
    setError("");
    setAdded(null);
    try {
      const res = await fetch(`/api/wallet?address=${encodeURIComponent(addr.trim())}`);
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Lookup failed");
      setData(j);
    } catch (e) {
      setError((e as Error).message);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  const w = data?.wallet;
  const ledgerTxs = w ? walletToTxs(w) : [];
  const ethValue = w && spot.prices.ETH ? w.ethBalance * spot.prices.ETH : undefined;
  const stableValue = w ? w.tokens.filter((t) => STABLES.has(t.symbol)).reduce((s, t) => s + t.balance, 0) : 0;

  return (
    <div className="stack-lg">
      <PageHead title="Wallet explorer" sub="Look up an Ethereum address through Etherscan. On-chain moves are added as transfers between your own wallets." />

      <form
        className="form-row rise"
        onSubmit={(e) => {
          e.preventDefault();
          lookup(address);
        }}
      >
        <div className="field" style={{ flex: "1 1 420px" }}>
          <label className="label" htmlFor="addr">Address</label>
          <input id="addr" className="input mono" placeholder="0x…" value={address} onChange={(e) => setAddress(e.target.value)} spellCheck={false} autoComplete="off" />
        </div>
        <button className="btn btn-primary kern-cut" disabled={loading || !address.trim()}>
          <Icon name="search" size={16} /> {loading ? "Looking up…" : "Look up"}
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            setAddress("demo");
            lookup("demo");
          }}
        >
          Try demo wallet
        </button>
      </form>

      {error && <div className="notice notice-danger" role="alert"><Icon name="close" size={16} />{error}</div>}

      {w && (
        <>
          {data.source === "demo" && (
            <div className="notice notice-info"><Icon name="eye" size={16} />Demo wallet with fictional history, so the page works without an API key.</div>
          )}
          <div className="grid grid-4">
            <Stat className="rise" label="Address" value={short(w.address)} sub={data.source === "demo" ? "Demo" : "Ethereum mainnet"} />
            <Stat className="rise rise-2" label="ETH balance" value={fmtAmt(w.ethBalance)} sub={ethValue != null ? `≈ ${fmtUsd(ethValue)}` : "–"} />
            <Stat className="rise rise-3" label="Tokens" value={String(w.tokens.length)} sub={stableValue ? `${fmtUsd(stableValue)} in stablecoins` : "From transfer history"} />
            <Stat className="rise rise-4" label="Transfers" value={String(w.transfers.length)} sub="Latest 200 of each kind" />
          </div>

          <div className="grid grid-main">
            <Panel
              title="Transfers"
              flush
              right={
                added == null ? (
                  <button className="btn btn-primary kern-cut btn-sm" disabled={!ledgerTxs.length} onClick={() => {
                      const before = snapshot();
                      const n = add(ledgerTxs, { label: `Wallet ${short(w.address)}`, source: "wallet" });
                      setAdded(n);
                      toast({ tone: "ok", text: `Added ${n} transfers from ${short(w.address)}`, action: { label: "Undo", run: () => (restore(before), setAdded(null)) } });
                    }}>
                    <Icon name="plus" size={14} /> Add {ledgerTxs.length} to ledger
                  </button>
                ) : (
                  <span className="badge badge-up"><Icon name="check" size={14} /> Added {added}</span>
                )
              }
            >
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Direction</th>
                      <th>Asset</th>
                      <th className="num">Amount</th>
                      <th>Counterparty</th>
                      <th>Tx</th>
                    </tr>
                  </thead>
                  <tbody>
                    {w.transfers.slice(0, 100).map((t) => (
                      <tr key={t.hash + t.asset}>
                        <td className="mono">{fmtDate(t.timestamp)}</td>
                        <td>
                          <span className={`badge ${t.direction === "in" ? "badge-up" : ""}`}>
                            <Icon name={t.direction === "in" ? "download" : "arrow-out"} size={12} /> {t.direction === "in" ? "In" : t.direction === "out" ? "Out" : "Self"}
                          </span>
                        </td>
                        <td><Asset ticker={t.asset} /></td>
                        <td className="num">{fmtAmt(t.amount)}</td>
                        <td className="mono small">{short(t.counterparty || "0x0000000000")}</td>
                        <td className="mono small">
                          {data.source === "demo" ? short(t.hash.padEnd(12, "0")) : <a href={`https://etherscan.io/tx/${t.hash}`} target="_blank" rel="noreferrer">{short(t.hash)}</a>}
                        </td>
                      </tr>
                    ))}
                    {!w.transfers.length && <tr><td colSpan={6} className="muted">No transfers found.</td></tr>}
                  </tbody>
                </table>
              </div>
            </Panel>
            <Panel title="Token balances">
              <div className="stack">
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <Asset ticker="ETH" />
                  <span className="mono">{fmtAmt(w.ethBalance)}</span>
                </div>
                {w.tokens.map((t) => (
                  <div key={t.contract} style={{ display: "flex", justifyContent: "space-between" }}>
                    <Asset ticker={t.symbol} />
                    <span className="mono">{fmtAmt(t.balance)}</span>
                  </div>
                ))}
                <p className="small muted">Token balances are summed from transfer history, so airdrops or rebasing tokens can differ from the chain.</p>
              </div>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
