"use client";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import { DUR, EASE } from "./motion";
import { toggleTheme } from "./theme";
import { useToast } from "./Toaster";
import { METHOD_LABEL } from "@/lib/fifo";
import { useLedger } from "@/lib/store";
import type { CostMethod } from "@/lib/types";

interface Command {
  id: string;
  label: string;
  group: string;
  icon: IconName;
  keywords?: string;
  run: () => void;
}

/** Ctrl/Cmd+K: jump anywhere or run an action without the mouse. */
export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const restore = useRef<HTMLElement | null>(null);
  const router = useRouter();
  const toast = useToast();
  const { settings, setSettings, encrypted, lockNow, loadSample, status } = useLedger();

  useEffect(() => {
    // Clear the search in the same update that opens or closes, so a quick reopen never shows stale text
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQ("");
        setActive(0);
        setOpen((o) => !o);
      }
    };
    const onOpen = () => {
      setQ("");
      setActive(0);
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("ledgerline:palette", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("ledgerline:palette", onOpen);
    };
  }, []);

  useEffect(() => {
    if (open) {
      restore.current = document.activeElement as HTMLElement;
      setTimeout(() => input.current?.focus(), 0);
    } else restore.current?.focus?.();
  }, [open]);

  const commands = useMemo<Command[]>(() => {
    const go = (href: string, label: string, icon: IconName): Command => ({ id: `go-${href}`, label, group: "Go to", icon, run: () => router.push(href) });
    const list: Command[] = [
      go("/", "Overview", "grid"),
      go("/import", "Import a CSV", "upload"),
      go("/wallet", "Wallet explorer", "wallet"),
      go("/backtest", "Backtest DCA vs lump sum", "trend"),
      go("/ledger", "Ledger and imports", "list"),
      go("/guide", "Guided tool: step by step", "bolt"),
      go("/why", "Why Ledgerline: market, competitors, FAQ", "globe"),
      go("/why#faq", "Frequently asked questions", "message"),
      go("/settings", "Settings", "sliders"),
      ...(Object.keys(METHOD_LABEL) as CostMethod[]).map((m) => ({
        id: `m-${m}`,
        label: `Use ${METHOD_LABEL[m]}`,
        group: "Calculation",
        icon: "bars" as IconName,
        keywords: "method cost basis",
        run: () => {
          setSettings({ method: m });
          toast({ tone: "info", text: `Now using ${METHOD_LABEL[m]}` });
        },
      })),
      {
        id: "region",
        label: settings.region === "india" ? "Switch to standard tax rules" : "Switch to India tax rules (INR, s.115BBH)",
        group: "Calculation",
        icon: "globe",
        keywords: "india inr vda tax country",
        run: () => setSettings({ region: settings.region === "india" ? "standard" : "india" }),
      },
      { id: "help", label: "Help and tour", group: "Help", icon: "help", keywords: "guide explain how docs", run: () => window.dispatchEvent(new Event("ledgerline:help")) },
      { id: "tour-page", label: "Replay the tour of this page", group: "Help", icon: "help", keywords: "walkthrough explain buttons", run: () => window.dispatchEvent(new CustomEvent("ledgerline:tour", { detail: { mode: "page" } })) },
      { id: "tour-all", label: "Walk through the whole app", group: "Help", icon: "arrow-right", keywords: "tour onboarding tutorial", run: () => window.dispatchEvent(new CustomEvent("ledgerline:tour", { detail: { mode: "walk" } })) },
      { id: "theme", label: "Toggle light or dark theme", group: "View", icon: "eye", keywords: "dark light mode", run: () => toggleTheme() },
      { id: "sample", label: "Load sample portfolio", group: "Data", icon: "bolt", keywords: "demo", run: () => { loadSample(); router.push("/"); toast({ tone: "ok", text: "Sample portfolio loaded" }); } },
    ];
    if (encrypted && status === "ready") list.push({ id: "lock", label: "Lock the ledger now", group: "Security", icon: "lock", keywords: "vault encrypt", run: lockNow });
    if (!encrypted) list.push({ id: "encrypt", label: "Turn on encryption", group: "Security", icon: "lock", keywords: "vault passphrase", run: () => router.push("/settings") });
    return list;
  }, [router, settings.region, setSettings, encrypted, status, lockNow, loadSample, toast]);

  const results = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return commands.filter((c) => words.every((w) => `${c.label} ${c.group} ${c.keywords ?? ""}`.toLowerCase().includes(w)));
  }, [q, commands]);

  const close = () => {
    setOpen(false);
    setQ("");
  };
  const run = (c: Command | undefined) => {
    if (!c) return;
    close();
    c.run();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="palette-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: DUR.fast }} onMouseDown={close}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            className="palette panel"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: DUR.base, ease: EASE }}
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === "Escape") close();
              else if (e.key === "ArrowDown") (e.preventDefault(), setActive((a) => Math.min(results.length - 1, a + 1)));
              else if (e.key === "ArrowUp") (e.preventDefault(), setActive((a) => Math.max(0, a - 1)));
              else if (e.key === "Enter") (e.preventDefault(), run(results[active]));
              else if (e.key === "Tab") e.preventDefault(); // keep focus in the dialog
            }}
          >
            <div className="palette-search">
              <Icon name="search" size={18} />
              <input
                ref={input}
                autoFocus
                value={q}
                onChange={(e) => (setQ(e.target.value), setActive(0))}
                placeholder="Type a command or page…"
                aria-label="Search commands"
                role="combobox"
                aria-expanded="true"
                aria-controls="palette-list"
                aria-activedescendant={results[active] ? `cmd-${results[active].id}` : undefined}
              />
              <kbd>Esc</kbd>
            </div>
            <ul id="palette-list" role="listbox" className="palette-list">
              {results.map((c, i) => (
                <li
                  key={c.id}
                  id={`cmd-${c.id}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => setActive(i)}
                  onClick={() => run(c)}
                >
                  {i === active && <motion.span layoutId="palette-active" className="palette-active" transition={{ duration: DUR.fast, ease: EASE }} />}
                  <Icon name={c.icon} size={16} />
                  <span className="palette-label">{c.label}</span>
                  <span className="palette-group">{c.group}</span>
                </li>
              ))}
              {!results.length && <li className="palette-empty">No matching command</li>}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
