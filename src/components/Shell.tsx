"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { CommandPalette } from "./CommandPalette";
import { Icon } from "./Icon";
import { DUR, EASE, EASE_ENTER } from "./motion";
import { currentTheme, toggleTheme } from "./theme";
import type { IconName } from "./icons";
import { LockScreen } from "./LockScreen";
import { useLedger } from "@/lib/store";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Overview", icon: "grid" },
  { href: "/import", label: "Import", icon: "upload" },
  { href: "/wallet", label: "Wallet", icon: "wallet" },
  { href: "/backtest", label: "Backtest", icon: "trend" },
  { href: "/ledger", label: "Ledger", icon: "list" },
  { href: "/guide", label: "Guided tool", icon: "bolt" },
  { href: "/why", label: "Why Ledgerline", icon: "globe" },
  { href: "/settings", label: "Settings", icon: "sliders" },
];

function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);
  useEffect(() => {
    setTheme(currentTheme());
    const sync = () => setTheme(currentTheme());
    window.addEventListener("ledgerline:theme", sync);
    return () => window.removeEventListener("ledgerline:theme", sync);
  }, []);
  const flip = (e: React.MouseEvent) => setTheme(toggleTheme({ x: e.clientX, y: e.clientY }));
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
              {path === n.href && <motion.span layoutId="nav-pill" className="nav-pill" transition={{ duration: DUR.slow, ease: EASE }} />}
              <Icon name={n.icon} />
              <span>{n.label}</span>
            </Link>
          ))}
        </nav>
        <div className="rail-foot">
          <button className="kbd-hint" onClick={() => window.dispatchEvent(new Event("ledgerline:palette"))} aria-label="Open command palette">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><Icon name="search" size={14} /> <span className="kbd-text">Search</span></span>
            <kbd>Ctrl K</kbd>
          </button>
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
      <main className="main">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={status === "locked" ? "locked" : path}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: { duration: DUR.slow, ease: EASE_ENTER } }}
            exit={{ opacity: 0, transition: { duration: DUR.fast } }}
          >
            {status === "locked" ? <LockScreen /> : status === "loading" ? null : children}
          </motion.div>
        </AnimatePresence>
      </main>
      <CommandPalette />
    </div>
  );
}
