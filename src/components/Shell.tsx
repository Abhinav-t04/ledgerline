"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import { LockScreen } from "./LockScreen";
import { useLedger } from "@/lib/store";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Overview", icon: "grid" },
  { href: "/import", label: "Import", icon: "upload" },
  { href: "/wallet", label: "Wallet", icon: "wallet" },
  { href: "/backtest", label: "Backtest", icon: "trend" },
  { href: "/ledger", label: "Ledger", icon: "list" },
  { href: "/settings", label: "Settings", icon: "sliders" },
];

function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);
  useEffect(() => {
    const t = document.documentElement.dataset.theme as "light" | "dark" | undefined;
    setTheme(t ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  }, []);
  const flip = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("ledgerline.theme", next);
    } catch {}
    setTheme(next);
    window.dispatchEvent(new Event("ledgerline:theme"));
  };
  return (
    <button className="btn btn-quiet btn-sm" onClick={flip} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
      <Icon name="eye" size={16} />
      <span className="small">{theme === "dark" ? "Light theme" : "Dark theme"}</span>
    </button>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { txs, status, encrypted, lockNow, settings } = useLedger();
  return (
    <div className="shell">
      <aside className="rail">
        <Link href="/" className="brand" aria-label="Ledgerline home">
          <span className="brand-tile kern-cut-sm">
            <Icon name="layers" size={16} />
          </span>
          <span className="brand-name">Ledgerline</span>
        </Link>
        <nav className="nav" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined}>
              <Icon name={n.icon} />
              <span>{n.label}</span>
            </Link>
          ))}
        </nav>
        <div className="rail-foot">
          {status === "ready" && (
            <span className="small muted mono">
              {txs.length} transactions · {settings.region === "india" ? "India" : settings.method.toUpperCase()}
            </span>
          )}
          {encrypted && status === "ready" && (
            <button className="btn btn-quiet btn-sm" onClick={lockNow}>
              <Icon name="lock" size={16} />
              <span className="small">Lock now</span>
            </button>
          )}
          <ThemeToggle />
        </div>
      </aside>
      <main className="main">{status === "locked" ? <LockScreen /> : status === "loading" ? null : children}</main>
    </div>
  );
}
