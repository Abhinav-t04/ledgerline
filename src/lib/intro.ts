"use client";
import { useSyncExternalStore } from "react";

/**
 * The opening animation (hero, rising tiles, rolling numbers, page fades) plays once per browser.
 * After that, pages show instantly. Actions you take (switching a method, opening a row) still animate.
 */
const KEY = "ledgerline.intro";
const EVT = "ledgerline:intro";

export function markIntroSeen() {
  try {
    localStorage.setItem(KEY, "1");
  } catch {}
  document.documentElement.dataset.intro = "seen";
  window.dispatchEvent(new Event(EVT));
}

export function resetIntro() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
  delete document.documentElement.dataset.intro;
  window.dispatchEvent(new Event(EVT));
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVT, cb);
  return () => window.removeEventListener(EVT, cb);
};

/** True once the opening animation has played. Server and first client render say false, so hydration matches. */
export function useIntroSeen(): boolean {
  return useSyncExternalStore(subscribe, () => document.documentElement.dataset.intro === "seen", () => false);
}
