"use client";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { DUR, EASE } from "./motion";
import { useToast } from "./Toaster";
import { pageTour, SHELL_TOUR, WALK_ORDER, type TourStep } from "@/content/tour";
import { resetIntro } from "@/lib/intro";
import { useLedger } from "@/lib/store";

/**
 * Guided tour: a spotlight and a card that explain every number and button, page by page.
 * Runs on its own the first time you open each page, and can be replayed from "Help and tour",
 * the command palette or the ? key. Esc leaves; arrow keys move.
 */

const KEY = "ledgerline.tours";
const readSeen = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};
const markSeen = (ids: string[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify([...new Set([...readSeen(), ...ids])]));
  } catch {}
};
const forgetAll = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {}
};

interface Run {
  steps: TourStep[];
  ids: string[];
  /** Pages still to visit after this one (full walkthrough only) */
  walk: string[] | null;
}
interface Pending {
  path: string;
  rest: string[] | null;
  shell: boolean;
}
interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const isVisible = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

/** Find the step's target, waiting a little for it to render. ok:false means skip this step. */
async function resolveStep(step: TourStep, cancelled: () => boolean): Promise<{ ok: boolean; el: Element | null }> {
  if (step.unless && document.querySelector(step.unless)) return { ok: false, el: null };
  if (!step.target) return { ok: true, el: null };
  const until = Date.now() + (step.wait ?? 400);
  for (;;) {
    const el = document.querySelector(step.target);
    if (el && isVisible(el)) return { ok: true, el };
    if (Date.now() >= until || cancelled()) return { ok: false, el: null };
    await sleep(100);
  }
}

const PAD = 8;
function place(rect: Box | null, card: { w: number; h: number }, vw: number, vh: number) {
  const m = 12;
  if (vw < 640) {
    // Phones: a sheet pinned to the edge away from the target
    const low = rect ? rect.top + rect.height / 2 > vh / 2 : false;
    return { top: low ? m : Math.max(m, vh - card.h - m), left: m };
  }
  if (!rect) return { top: Math.max(m, (vh - card.h) / 2), left: Math.max(m, (vw - card.w) / 2) };
  const gap = 14;
  const below = rect.top + rect.height + PAD + gap;
  const above = rect.top - PAD - gap - card.h;
  const right = rect.left + rect.width + PAD + gap;
  const left = rect.left - PAD - gap - card.w;
  const cx = rect.left + rect.width / 2 - card.w / 2;
  const cy = rect.top + rect.height / 2 - card.h / 2;
  let t: number;
  let l: number;
  if (below + card.h <= vh - m) [t, l] = [below, cx];
  else if (above >= m) [t, l] = [above, cx];
  else if (right + card.w <= vw - m) [t, l] = [cy, right];
  else if (left >= m) [t, l] = [cy, left];
  else [t, l] = [vh - card.h - m, vw - card.w - m]; // target fills the screen: tuck the card in a corner
  return { top: Math.min(Math.max(m, t), Math.max(m, vh - card.h - m)), left: Math.min(Math.max(m, l), Math.max(m, vw - card.w - m)) };
}

export function TourHost() {
  const path = usePathname();
  const router = useRouter();
  const toast = useToast();
  const { txs, status, loadSample } = useLedger();
  const hasData = txs.length > 0;

  const [run, setRun] = useState<Run | null>(null);
  const [i, setI] = useState(0);
  const [el, setEl] = useState<Element | null>(null);
  const [rect, setRect] = useState<Box | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [card, setCard] = useState({ w: 380, h: 240 });
  const [vp, setVp] = useState({ w: 1280, h: 800 });

  const token = useRef(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const restore = useRef<HTMLElement | null>(null);
  const runPath = useRef("");
  const runRef = useRef<Run | null>(null);
  runRef.current = run;
  const helpRef = useRef(false);
  helpRef.current = helpOpen;

  const close = useCallback((markDone = true) => {
    token.current++;
    const r = runRef.current;
    if (r && markDone) markSeen(r.ids);
    setRun(null);
    setEl(null);
    setRect(null);
    setPending(null);
    restore.current?.focus?.();
  }, []);

  /** Move to the next (or previous) step that can actually be shown */
  const goTo = useCallback(
    async (r: Run, start: number, dir: 1 | -1) => {
      const my = ++token.current;
      for (let k = start; k >= 0 && k < r.steps.length; k += dir) {
        const res = await resolveStep(r.steps[k], () => token.current !== my);
        if (token.current !== my) return;
        if (res.ok) {
          setI(k);
          setEl(res.el);
          return;
        }
      }
      if (dir === 1) {
        // Past the last step: finish this page, then carry on with the walkthrough if there is one
        markSeen(r.ids);
        const [next, ...rest] = r.walk ?? [];
        if (next) {
          setRun(null);
          setEl(null);
          setRect(null);
          setPending({ path: next, rest, shell: false });
          router.push(next);
        } else close(false);
      }
    },
    [router, close],
  );

  const begin = useCallback(
    (steps: TourStep[], ids: string[], walk: string[] | null) => {
      if (!steps.length) return;
      restore.current = (document.activeElement as HTMLElement) ?? null;
      runPath.current = window.location.pathname;
      const r: Run = { steps, ids, walk };
      setRun(r);
      setI(0);
      void goTo(r, 0, 1);
    },
    [goTo],
  );

  const startPage = useCallback(
    (walk: string[] | null = null, shell = false) => {
      const t = pageTour(window.location.pathname, txs.length > 0);
      const steps = [...(shell ? SHELL_TOUR.steps : []), ...(t?.steps ?? [])];
      begin(steps, [...(shell ? [SHELL_TOUR.id] : []), ...(t ? [t.id] : [])], walk);
    },
    [begin, txs.length],
  );

  const startWalk = useCallback(() => {
    const rest = WALK_ORDER.slice(1) as string[];
    if (window.location.pathname === "/") startPage(rest, true);
    else {
      setPending({ path: "/", rest, shell: true });
      router.push("/");
    }
  }, [router, startPage]);

  // First visit to a page: start its tour once the page has settled
  useEffect(() => {
    if (status !== "ready" || run || pending || helpOpen) return;
    const t = pageTour(path, hasData);
    const seen = readSeen();
    const needShell = !seen.includes(SHELL_TOUR.id);
    const needPage = !!t && !seen.includes(t.id);
    if (!needShell && !needPage) return;
    const timer = setTimeout(() => {
      if (runRef.current || helpRef.current) return;
      const steps = [...(needShell ? SHELL_TOUR.steps : []), ...(needPage && t ? t.steps : [])];
      begin(steps, [...(needShell ? [SHELL_TOUR.id] : []), ...(needPage && t ? [t.id] : [])], null);
    }, needShell ? 1600 : 900);
    return () => clearTimeout(timer);
  }, [path, status, hasData, run, pending, helpOpen, begin]);

  // Full walkthrough: after navigating, start the next page's tour once it is ready
  useEffect(() => {
    if (!pending || path !== pending.path || status !== "ready") return;
    const timer = setTimeout(() => {
      const p = pending;
      setPending(null);
      const t = pageTour(p.path, hasData);
      const steps = [...(p.shell ? SHELL_TOUR.steps : []), ...(t?.steps ?? [])];
      begin(steps, [...(p.shell ? [SHELL_TOUR.id] : []), ...(t ? [t.id] : [])], p.rest);
    }, 800);
    return () => clearTimeout(timer);
  }, [pending, path, status, hasData, begin]);

  // Leaving the page by any other route (a link, the palette) ends the tour for good
  useEffect(() => {
    if (run && !pending && path !== runPath.current) close();
  }, [path, run, pending, close]);

  // A walkthrough that never reaches its next page must not block tours for ever
  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => setPending(null), 10000);
    return () => clearTimeout(t);
  }, [pending]);

  // Events from the Help button, the command palette and the ? key
  useEffect(() => {
    const onTour = (e: Event) => {
      const mode = (e as CustomEvent<{ mode?: string }>).detail?.mode;
      setHelpOpen(false);
      setTimeout(() => (mode === "walk" ? startWalk() : startPage(null, false)), 120);
    };
    const onHelp = () => {
      restore.current = document.activeElement as HTMLElement;
      setHelpOpen((o) => !o);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "?" || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      e.preventDefault();
      onHelp();
    };
    window.addEventListener("ledgerline:tour", onTour);
    window.addEventListener("ledgerline:help", onHelp);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("ledgerline:tour", onTour);
      window.removeEventListener("ledgerline:help", onHelp);
      window.removeEventListener("keydown", onKey);
    };
  }, [startPage, startWalk]);

  // Keep the spotlight on the target: scroll it into view, then follow scrolling, resizing and layout shifts
  const measure = useCallback(() => {
    if (!el || !el.isConnected) return setRect(null);
    const r = el.getBoundingClientRect();
    setRect((p) => (p && p.top === r.top && p.left === r.left && p.width === r.width && p.height === r.height ? p : { top: r.top, left: r.left, width: r.width, height: r.height }));
    setVp((p) => (p.w === innerWidth && p.h === innerHeight ? p : { w: innerWidth, h: innerHeight }));
  }, [el]);

  useLayoutEffect(() => {
    if (!run) return;
    if (!el) {
      setRect(null);
      setVp({ w: innerWidth, h: innerHeight });
      return;
    }
    const tall = el.getBoundingClientRect().height > innerHeight * 0.7;
    el.scrollIntoView({ block: tall ? "start" : "center", inline: "center", behavior: "auto" });
    measure();
    const raf = requestAnimationFrame(measure);
    const on = () => requestAnimationFrame(measure);
    window.addEventListener("scroll", on, true);
    window.addEventListener("resize", on);
    const ro = new ResizeObserver(on);
    ro.observe(el);
    const poll = setInterval(measure, 500);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on, true);
      window.removeEventListener("resize", on);
      ro.disconnect();
      clearInterval(poll);
    };
  }, [run, el, measure]);

  // Measure the card, and put keyboard focus on Next after each step
  useLayoutEffect(() => {
    const c = cardRef.current;
    if (!c) return;
    const b = c.getBoundingClientRect();
    setCard((p) => (Math.abs(p.w - b.width) < 1 && Math.abs(p.h - b.height) < 1 ? p : { w: b.width, h: b.height }));
  }, [run, i, vp.w]);
  useEffect(() => {
    if (run) nextRef.current?.focus({ preventScroll: true });
  }, [run, i]);

  if (!run && !helpOpen) return null;

  const total = run?.steps.length ?? 0;
  const step = run?.steps[i];
  const last = !!run && i >= total - 1 && !(run.walk && run.walk.length);
  const pos = place(rect, card, vp.w, vp.h);
  const spot = rect ? { top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 } : null;

  return (
    <>
      {run && step && (
        <>
          <div className="tour-block" aria-hidden />
          {spot ? <div className="tour-spot" style={spot} aria-hidden /> : <div className="tour-dim" aria-hidden />}
          <div
            ref={cardRef}
            className="tour-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tour-title"
            aria-describedby="tour-body"
            style={{ top: pos.top, left: pos.left }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                close();
              } else if (e.key === "ArrowRight") {
                e.preventDefault();
                void goTo(run, i + 1, 1);
              } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                void goTo(run, i - 1, -1);
              } else if (e.key === "Tab") {
                // Keep focus inside the card
                const f = [...(cardRef.current?.querySelectorAll<HTMLElement>("button:not([disabled])") ?? [])];
                if (!f.length) return;
                const at = f.indexOf(document.activeElement as HTMLElement);
                const to = e.shiftKey ? (at <= 0 ? f.length - 1 : at - 1) : at === f.length - 1 ? 0 : at + 1;
                e.preventDefault();
                f[to].focus();
              }
            }}
          >
            <div className="tour-bar" aria-hidden>
              <i style={{ width: `${((i + 1) / total) * 100}%` }} />
            </div>
            <div key={i} className="tour-step">
              <h2 id="tour-title" className="tour-title">{step.title}</h2>
              <p id="tour-body" className="tour-body">{step.body}</p>
            </div>
            <div className="tour-foot">
              <span className="tour-count" aria-live="polite">{i + 1} of {total}</span>
              <div className="actions">
                <button className="btn btn-quiet btn-sm" onClick={() => close()}>Skip tour</button>
                <button className="btn btn-ghost btn-sm" onClick={() => void goTo(run, i - 1, -1)} disabled={i === 0}>Back</button>
                <button ref={nextRef} className="btn btn-primary kern-cut btn-sm" onClick={() => void goTo(run, i + 1, 1)}>
                  {last ? "Done" : run.walk?.length && i >= total - 1 ? "Next page" : "Next"}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      <AnimatePresence>
        {helpOpen && (
          <HelpDialog
            hasData={hasData}
            onClose={() => {
              setHelpOpen(false);
              restore.current?.focus?.();
            }}
            onPage={() => window.dispatchEvent(new CustomEvent("ledgerline:tour", { detail: { mode: "page" } }))}
            onWalk={() => window.dispatchEvent(new CustomEvent("ledgerline:tour", { detail: { mode: "walk" } }))}
            onSample={() => {
              setHelpOpen(false);
              loadSample();
              toast({ tone: "ok", text: "Sample portfolio loaded." });
              if (path !== "/") router.push("/");
              // The Overview tour for a loaded ledger starts by itself the first time; replay it if it was seen before
              setTimeout(() => window.dispatchEvent(new CustomEvent("ledgerline:tour", { detail: { mode: "page" } })), 900);
            }}
            onReset={() => {
              forgetAll();
              resetIntro();
              toast({ tone: "ok", text: "Done. The opening animation and every tour will play again the next time you open a page." });
              setHelpOpen(false);
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}

function HelpDialog({
  hasData,
  onClose,
  onPage,
  onWalk,
  onSample,
  onReset,
}: {
  hasData: boolean;
  onClose: () => void;
  onPage: () => void;
  onWalk: () => void;
  onSample: () => void;
  onReset: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("button, a")?.focus();
  }, []);
  return (
    <motion.div className="palette-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: DUR.fast }} onMouseDown={onClose}>
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-title"
        className="help panel"
        initial={{ opacity: 0, y: -12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.98 }}
        transition={{ duration: DUR.base, ease: EASE }}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          else if (e.key === "Tab") {
            const f = [...(ref.current?.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]") ?? [])];
            if (!f.length) return;
            const at = f.indexOf(document.activeElement as HTMLElement);
            const to = e.shiftKey ? (at <= 0 ? f.length - 1 : at - 1) : at === f.length - 1 ? 0 : at + 1;
            e.preventDefault();
            f[to].focus();
          }
        }}
      >
        <div className="panel-head">
          <h2 id="help-title">Help and tour</h2>
          <button className="btn btn-quiet icon-btn" onClick={onClose} aria-label="Close help"><Icon name="close" size={16} /></button>
        </div>
        <div className="help-list">
          <button className="help-item" onClick={onPage}>
            <Icon name="help" /> <span><b>Tour of this page</b>Points at every number and button here and says what it does.</span>
          </button>
          <button className="help-item" onClick={onWalk}>
            <Icon name="arrow-right" /> <span><b>Walk through the whole app</b>The menu first, then each of the eight pages in turn.</span>
          </button>
          {!hasData && (
            <button className="help-item" onClick={onSample}>
              <Icon name="bolt" /> <span><b>Explore with sample data</b>Loads made-up trades, then tours the Overview with real numbers on screen.</span>
            </button>
          )}
          <Link className="help-item" href="/guide" onClick={onClose}>
            <Icon name="bolt" /> <span><b>Guided tool</b>Six steps from an exchange file to a tax-ready export.</span>
          </Link>
          <Link className="help-item" href="/why#faq" onClick={onClose}>
            <Icon name="message" /> <span><b>Questions and answers</b>The FAQ on the Why Ledgerline page.</span>
          </Link>
          <button className="help-item" onClick={onReset}>
            <Icon name="clock" /> <span><b>Show the opening animation and tours again</b>Resets what has already been shown on this device.</span>
          </button>
        </div>
        <div className="help-foot small muted">
          <span><kbd>?</kbd> opens this help</span>
          <span><kbd>Ctrl K</kbd> search and commands</span>
          <span><kbd>Esc</kbd> closes a tour or dialog</span>
          <span><kbd>←</kbd> <kbd>→</kbd> move through a tour</span>
        </div>
      </motion.div>
    </motion.div>
  );
}
