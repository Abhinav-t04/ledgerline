"use client";

/**
 * Theme switch with a circular reveal from the point clicked (View Transitions API).
 * Falls back to an instant switch where unsupported or when the user prefers reduced motion.
 */
export function currentTheme(): "light" | "dark" {
  const t = document.documentElement.dataset.theme as "light" | "dark" | undefined;
  return t ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}

function apply(next: "light" | "dark") {
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem("ledgerline.theme", next);
  } catch {}
  window.dispatchEvent(new Event("ledgerline:theme"));
}

export function toggleTheme(origin?: { x: number; y: number }): "light" | "dark" {
  const next = currentTheme() === "dark" ? "light" : "dark";
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!doc.startViewTransition || reduce) {
    apply(next);
    return next;
  }
  const x = origin?.x ?? innerWidth / 2;
  const y = origin?.y ?? innerHeight / 2;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const vt = doc.startViewTransition(() => apply(next));
  vt.ready
    .then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 480, easing: "cubic-bezier(0.2, 0, 0, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    })
    .catch(() => {});
  return next;
}
