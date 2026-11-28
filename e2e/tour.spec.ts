import { expect, test } from "@playwright/test";

// These tests need the tour and the opening animation, so they do not call quiet().

test("first visit: the app frame tour starts by itself, Esc leaves it, and it does not return", async ({ page }) => {
  await page.goto("/");
  const card = page.getByRole("dialog", { name: "Welcome to Ledgerline" });
  await expect(card).toBeVisible({ timeout: 8000 });
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("dialog", { name: "Ledgerline logo" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".tour-card")).toHaveCount(0);
  await page.reload();
  await page.waitForTimeout(3000);
  await expect(page.locator(".tour-card")).toHaveCount(0);
});

test("opening animation plays once: second visit has no intro classes running", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).not.toHaveAttribute("data-intro", "seen");
  await expect(page.locator("html")).toHaveAttribute("data-intro", "seen", { timeout: 9000 });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-intro", "seen");
});

test("Help and tour: replays this page, and the logo goes home", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("ledgerline.intro", "1");
    localStorage.setItem("ledgerline.tours", JSON.stringify(["shell", "/:empty", "/:data", "/import", "/wallet", "/backtest", "/ledger", "/guide", "/why", "/settings"]));
  });
  await page.goto("/ledger");
  await page.getByRole("button", { name: "Help and tour" }).click();
  await page.getByRole("button", { name: /Tour of this page/ }).click();
  await expect(page.getByRole("dialog", { name: "Ledger" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Ledgerline home" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("wide, laptop and phone screens: no horizontal overflow on the Overview", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("ledgerline.intro", "1");
    localStorage.setItem("ledgerline.tours", JSON.stringify(["shell", "/:empty", "/:data"]));
  });
  for (const [w, h] of [[2560, 1440], [1920, 1080], [1366, 768], [1024, 768], [820, 1180], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    await page.getByRole("button", { name: /Load sample portfolio/ }).click();
    await expect(page.getByText("Realized gain", { exact: true })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${w}x${h}`).toBeLessThanOrEqual(1);
    await page.evaluate(() => localStorage.clear());
  }
});
