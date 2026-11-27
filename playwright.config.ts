import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PORT ?? 3210);

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: `http://localhost:${port}`,
    ...devices["Desktop Chrome"],
    // Use a system Chrome when one is provided (local runs); CI installs Playwright's Chromium
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH, args: ["--no-sandbox"] } : {},
  },
  webServer: { command: `npx next start -p ${port}`, port, reuseExistingServer: !process.env.CI, timeout: 60_000 },
});
