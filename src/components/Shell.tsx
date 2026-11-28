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
import { TourHost } from "./Tour";
import { markIntroSeen, useIntroSeen } from "@/lib/intro";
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
    <button className="btn btn-quiet btn-sm" data-tour="theme" onClick={flip} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
      <Icon name="eye" size={16} />
      <span className="small">{theme === "dark" ? "Light theme" : "Dark theme"}</span>
    </button>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { txs, status, encrypted, lockNow, settings } = useLedger();
  const seen = useIntroSeen();

  // The opening animation plays once; after about 5 seconds it is marked as seen for good
  useEffect(() => {
    if (seen) return;
    const t = setTimeout(markIntroSeen, 5000);
    return () => clearTimeout(t);
  }, [seen]);

  // One title per page, so browser tabs, history and screen readers can tell the pages apart
  useEffect(() => {
    const label = NAV.find((n) => n.href === path)?.label;
    document.title = label ? `${label} · Ledgerline` : "Ledgerline · crypto PnL, tax and backtests";
  }, [path]);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <aside className="rail">
        <Link
          href="/"
          className="brand"
          data-tour="brand"
          aria-label="Ledgerline home"
          onClick={() => {
            // Already on the home page: scroll back to the top instead of doing nothing
            if (path === "/") window.scrollTo({ top: 0, behavior: seen ? "auto" : "smooth" });
          }}
        >
          <span className="brand-tile kern-cut-sm">
            <Icon name="layers" size={16} />
          </span>
          <span className="brand-name">Ledgerline</span>
        </Link>
        <nav className="nav" aria-label="Main" data-tour="nav">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} data-tour={`nav${n.href}`} aria-current={path === n.href ? "page" : undefined} title={n.label}>
              {path === n.href && <motion.span layoutId="nav-pill" className="nav-pill" transition={{ duration: DUR.slow, ease: EASE }} />}
              <Icon name={n.icon} />
              <span className="nav-label">{n.label}</span>
            </Link>
          ))}
        </nav>
        <div className="rail-foot">
          <button className="kbd-hint" data-tour="palette" onClick={() => window.dispatchEvent(new Event("ledgerline:palette"))} aria-label="Open command palette">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><Icon name="search" size={14} /> <span className="kbd-text">Search</span></span>
            <kbd>Ctrl K</kbd>
          </button>
          {status === "ready" && (
            <span className="small muted mono" data-tour="count">
              {txs.length} transactions · {settings.region === "india" ? "India" : settings.method.toUpperCase()}
            </span>
          )}
          {encrypted && status === "ready" && (
            <button className="btn btn-quiet btn-sm" data-tour="lock" onClick={lockNow}>
              <Icon name="lock" size={16} />
              <span className="small">Lock now</span>
            </button>
          )}
          <button className="btn btn-quiet btn-sm" data-tour="help" onClick={() => window.dispatchEvent(new Event("ledgerline:help"))} aria-label="Help and tour" aria-haspopup="dialog">
            <Icon name="help" size={16} />
            <span className="small">Help and tour</span>
          </button>
          <ThemeToggle />
        </div>
      </aside>
      <main className="main" id="main" tabIndex={-1}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={status === "locked" ? "locked" : path}
            initial={seen ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: { duration: seen ? 0 : DUR.slow, ease: EASE_ENTER } }}
            exit={{ opacity: 0, transition: { duration: seen ? 0 : DUR.fast } }}
          >
            {status === "locked" ? <LockScreen /> : status === "loading" ? null : children}
          </motion.div>
        </AnimatePresence>
      </main>
      <CommandPalette />
      <TourHost />
    </div>
  );
}
