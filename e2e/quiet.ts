import type { Page } from "@playwright/test";

/** Mark the opening animation and every tour as already shown, so they never sit on top of what a test clicks. */
export async function quiet(page: Page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("ledgerline.intro", "1");
      localStorage.setItem("ledgerline.tours", JSON.stringify(["shell", "/:empty", "/:data", "/import", "/wallet", "/backtest", "/ledger", "/guide", "/why", "/settings"]));
    } catch {}
  });
}
