import { defineConfig, devices } from "@playwright/test";

// Specs run against an already-running app and local Supabase stack:
//   bun run db:start && bun --filter @memolib6/web dev
const BASE_URL = process.env.MEMOLIB_E2E_BASE_URL ?? "http://127.0.0.1:5601";

export const STORAGE_STATE = "tests/e2e/.auth/owner.json";

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "./tests/e2e/.results",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"], ["html", { outputFolder: "./tests/e2e/.report", open: "never" }]],
  expect: { timeout: 10_000 },
  timeout: 90_000,
  use: {
    baseURL: BASE_URL,
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    locale: "en-US",
    timezoneId: "UTC",
    colorScheme: "light",
  },
  projects: [
    // Signs in once and saves the session for the other projects.
    { name: "setup", testMatch: /auth\.setup\.ts$/ },
    {
      name: "desktop-chromium",
      dependencies: ["setup"],
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
        storageState: STORAGE_STATE,
      },
    },
    {
      // Firefox catches layout bugs Chromium hides. Scoped to the cross-browser
      // specs.
      name: "firefox",
      dependencies: ["setup"],
      testMatch: /\.xbrowser\.spec\.ts$/,
      use: {
        ...devices["Desktop Firefox"],
        viewport: { width: 1440, height: 900 },
        storageState: STORAGE_STATE,
      },
    },
  ],
});
