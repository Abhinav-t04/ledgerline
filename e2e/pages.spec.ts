import { expect, test } from "@playwright/test";
import { quiet } from "./quiet";

test.beforeEach(async ({ page }) => {
  await quiet(page);
});

test("why page: sections, FAQ opens, sources linked", async ({ page }) => {
  await page.goto("/why");
  await expect(page.getByRole("heading", { name: "Why Ledgerline", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Who else does this/ })).toBeVisible();
  const q = page.getByText("Is this tax advice?");
  await q.click();
  await expect(page.getByText("Have a qualified accountant review anything you file", { exact: false })).toBeVisible();
  expect(await page.locator(".why-sources li a").count()).toBeGreaterThan(8);
  await page.screenshot({ path: "docs/screens/why.png", fullPage: true });
});

test("guided tool: walks all six steps with the sample", async ({ page }) => {
  await page.goto("/guide");
  await page.getByRole("radio", { name: /India/ }).click();
  await page.getByRole("button", { name: /Next: Bring/ }).click();
  await expect(page.getByRole("button", { name: /Next: Check/ })).toBeDisabled();
  await page.getByRole("button", { name: "Load the sample" }).click();
  await expect(page.getByText(/transactions loaded/)).toBeVisible();
  await page.getByRole("button", { name: /Next: Check/ }).click();
  await expect(page.getByText(/transactions across/)).toBeVisible();
  await page.getByRole("button", { name: /Next: Pick/ }).click();
  await page.getByRole("button", { name: /HIFO/ }).click();
  await page.getByRole("button", { name: /Next: Review/ }).click();
  await expect(page.getByText("Realized gain", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Next: Export/ }).click();
  await expect(page.getByRole("button", { name: /Schedule VDA working CSV/ })).toBeVisible();
  await page.screenshot({ path: "docs/screens/guide.png", fullPage: true });
});

test("settings: backup downloads and restore round-trips", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Load sample portfolio/ }).click();
  await page.goto("/settings");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Download backup/ }).click()]);
  const path = await dl.path();
  await page.getByRole("button", { name: /Erase…/ }).click();
  await page.getByRole("button", { name: /^Erase \d+/ }).click();
  await expect(page.getByRole("button", { name: /Download backup/ })).toBeDisabled();
  await page.getByLabel("Backup file").setInputFiles(path!);
  await expect(page.getByRole("button", { name: /Download backup/ })).toBeEnabled();
  await page.screenshot({ path: "docs/screens/settings.png", fullPage: true });
});

test("wallet page lists real public wallets with sources; demo still works offline", async ({ page }) => {
  await page.goto("/wallet");
  await expect(page.getByText("Internet Archive")).toBeVisible();
  await expect(page.getByText("Protocol Guild")).toBeVisible();
  expect(await page.getByRole("link", { name: "source" }).count()).toBe(4);
  await page.getByRole("button", { name: "Try demo wallet" }).click();
  await expect(page.getByText("Demo wallet with fictional history")).toBeVisible();
});
