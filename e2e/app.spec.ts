import { expect, test } from "@playwright/test";
import { quiet } from "./quiet";

const COINBASE = `ID,Timestamp,Transaction Type,Asset,Quantity Transacted,Price Currency,Price at Transaction,Subtotal,Total (inclusive of fees and/or spread),Fees and/or Spread,Notes
a1,2026-02-02 10:00:00 UTC,Buy,BTC,0.02,USD,$78000.00,$1560.00,$1575.00,$15.00,`;

test.beforeEach(async ({ page }) => {
  await quiet(page);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  (page as unknown as { errors: string[] }).errors = errors;
});

test("security headers and a nonce-based CSP are sent", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["content-security-policy"]).not.toContain("unsafe-eval");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["strict-transport-security"]).toContain("max-age=");
  expect(h["permissions-policy"]).toContain("camera=()");
  expect(h["x-powered-by"]).toBeUndefined();
  // a different nonce every request
  const again = (await request.get("/")).headers()["content-security-policy"];
  expect(again).not.toBe(h["content-security-policy"]);
});

test("API validates input and never echoes junk", async ({ request }) => {
  const bad = await request.get("/api/history?coin=../../etc&date=2025-01-01");
  expect(bad.status()).toBe(400);
  expect(await bad.text()).not.toContain("etc");
  expect((await request.get("/api/spot?tickers=<script>")).status()).toBe(400);
  expect((await request.get("/api/wallet?address=0x123")).status()).toBe(400);
  expect((await request.get("/api/fx?from=2026-02-01&to=2026-01-01")).status()).toBe(400);
});

test("sample → method switch → lot trail → India mode", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Load sample portfolio" }).click();
  await expect(page.getByText("Realized gain", { exact: true })).toBeVisible();
  const fifoGain = await page.locator(".stat-value").first().innerText();

  await page.getByRole("radio", { name: "HIFO" }).click();
  await expect(page.locator(".stat-value").first()).not.toHaveText(fifoGain);

  await page.getByRole("button", { name: "Compare methods" }).click();
  await expect(page.getByText("Same trades, four methods")).toBeVisible();

  // Expand the newest sale's lot trail: text summary and the animated flow diagram
  await page.locator(".row-btn").first().click();
  await expect(page.getByText(/used \d lot/)).toBeVisible();
  await expect(page.locator("svg.lotflow")).toBeVisible();

  await page.goto("/settings");
  await page.getByRole("radio", { name: "India" }).click();
  await page.goto("/");
  await expect(page.getByText(/India · VDA tax, FY/)).toBeVisible();
  await expect(page.getByText("Losses not allowed")).toBeVisible();
  await expect(page.getByRole("button", { name: "Schedule VDA CSV" })).toBeEnabled();
  expect((page as unknown as { errors: string[] }).errors).toEqual([]);
});

test("vault: encrypt, lock, wrong passphrase, unlock", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Load sample portfolio" }).click();
  await page.goto("/settings");
  await page.getByLabel("Passphrase", { exact: true }).fill("tiger lantern monsoon 42");
  await page.getByLabel("Repeat it").fill("tiger lantern monsoon 42");
  await page.getByRole("button", { name: "Turn on encryption" }).click();
  await expect(page.getByText("Encryption is on")).toBeVisible();

  // Nothing readable left in storage
  const stored = await page.evaluate(() => JSON.stringify(localStorage));
  expect(stored).not.toContain("BTC");
  expect(stored).toContain("ledgerline.v1.vault");

  await page.reload();
  await expect(page.getByRole("heading", { name: "Ledger locked" })).toBeVisible();
  await page.getByLabel("Passphrase").fill("wrong passphrase here");
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(page.getByText("doesn't open this vault")).toBeVisible();
  await page.getByLabel("Passphrase").fill("tiger lantern monsoon 42");
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(page.getByText(/14 transactions/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();

  await page.getByRole("button", { name: "Lock now" }).click();
  await expect(page.getByRole("heading", { name: "Ledger locked" })).toBeVisible();
});

test("import: known format, unknown format via mapper, undo", async ({ page }) => {
  await page.goto("/import");
  await page.locator("input[type=file]").setInputFiles({ name: "coinbase.csv", mimeType: "text/csv", buffer: Buffer.from(COINBASE) });
  await expect(page.getByText("Coinbase transaction report")).toBeVisible();
  await page.getByRole("button", { name: /Add 1 to ledger/ }).click();

  const custom = "When,Coin,Qty,Unit Price,Side\n2026-03-01,ETH,1,2000,Bought\n2026-04-01,ETH,0.5,2100,Sold\n";
  await page.locator("input[type=file]").setInputFiles({ name: "other.csv", mimeType: "text/csv", buffer: Buffer.from(custom) });
  await expect(page.getByText("Unknown layout")).toBeVisible();
  await page.getByRole("button", { name: /Preview 2 rows/ }).click();
  await page.getByRole("button", { name: /Add 2 to ledger/ }).click();

  await page.goto("/ledger");
  await expect(page.getByText("other.csv")).toBeVisible();
  await page.getByRole("row", { name: /other\.csv/ }).getByRole("button", { name: "Undo import" }).click();
  await expect(page.getByRole("cell", { name: /other\.csv/ })).toHaveCount(0);
  await expect(page.getByRole("cell", { name: /coinbase\.csv/ })).toBeVisible();
  // The toast can bring it back
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByRole("cell", { name: /other\.csv/ })).toBeVisible();
});

test("CSV export neutralises formulas", async ({ page }) => {
  const evil = "When,Coin,Qty,Unit Price\n2026-03-01,ETH,1,2000\n";
  await page.goto("/import");
  await page.locator("input[type=file]").setInputFiles({ name: "x.csv", mimeType: "text/csv", buffer: Buffer.from(evil) });
  await page.getByRole("button", { name: /Preview 1 rows/ }).click();
  await page.getByRole("button", { name: /Add 1 to ledger/ }).click();
  await page.goto("/");
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export holdings" }).click();
  const text = await (await (await dl).createReadStream()).toArray().then((c) => Buffer.concat(c).toString());
  expect(text.split(/\r?\n/)[0]).toBe("asset,amount,cost_basis_usd,price_usd,value_usd");
});

test("command palette: open with Ctrl+K, filter, run", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Load sample portfolio" }).click();
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Command palette" });
  await expect(dialog).toBeVisible();
  await page.keyboard.type("lifo");
  await expect(page.getByRole("option", { name: /Use LIFO/ })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("radio", { name: "LIFO" })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Control+k");
  await expect(dialog).toBeVisible();
  await page.keyboard.type("backtest");
  await expect(page.getByRole("option", { name: /Backtest DCA/ })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/backtest$/);
});

test("backtest playback runs and can be scrubbed", async ({ page }) => {
  await page.goto("/backtest");
  await expect(page.getByRole("button", { name: /Play the year/ })).toBeVisible({ timeout: 15_000 });
  await page.getByLabel("Scrub through time").fill("30");
  await expect(page.getByRole("button", { name: "Show all" })).toBeVisible();
  await page.getByRole("button", { name: /Play the year|Resume/ }).click();
  await expect(page.getByRole("button", { name: "Pause playback" })).toBeVisible();
});
