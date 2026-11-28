import { expect, test } from "@playwright/test";
import { quiet } from "./quiet";

test.beforeEach(async ({ page }) => {
  await quiet(page);
});

test("settings: every control changes something and persists", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  // Method select
  await page.getByLabel("Cost-basis method").selectOption("hifo");
  await expect(page.getByLabel("Cost-basis method")).toHaveValue("hifo");
  // Region
  await page.getByRole("radiogroup", { name: "Tax rules" }).getByRole("radio", { name: "India" }).click();
  await expect(page.getByRole("radiogroup", { name: "Tax rules" }).getByRole("radio", { name: "India" })).toHaveAttribute("aria-checked", "true");
  // Reload: persisted
  await page.reload();
  await expect(page.getByLabel("Cost-basis method")).toHaveValue("hifo");
  await expect(page.getByRole("radiogroup", { name: "Tax rules" }).getByRole("radio", { name: "India" })).toHaveAttribute("aria-checked", "true");
  // Back to standard, currency INR
  await page.getByRole("radiogroup", { name: "Tax rules" }).getByRole("radio", { name: "Standard" }).click();
  await page.getByRole("radiogroup", { name: "Display currency" }).getByRole("radio", { name: "INR" }).click();
  await expect(page.getByRole("radiogroup", { name: "Display currency" }).getByRole("radio", { name: "INR" })).toHaveAttribute("aria-checked", "true");
  // Encrypt
  await page.getByLabel("Passphrase", { exact: true }).fill("correct horse battery");
  await page.getByLabel("Repeat it").fill("correct horse battery");
  await page.getByRole("button", { name: "Turn on encryption" }).click();
  await expect(page.getByText("Encrypted", { exact: true })).toBeVisible({ timeout: 15000 });
  await page.getByLabel("Auto-lock").selectOption("5");
  expect(errors).toEqual([]);
});
