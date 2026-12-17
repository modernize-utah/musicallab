import { defineConfig, devices } from "@playwright/test";

const e2eSessionSecret = process.env.E2E_SESSION_SECRET || "e2e-session-secret";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  // Each spec seeds a show through dozens of transactions. More workers than this exhaust the
  // database pool and fail with Prisma transaction timeouts rather than real errors.
  workers: process.env.CI ? 2 : 3,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "on-first-retry",
    extraHTTPHeaders: { "x-e2e-secret": e2eSessionSecret },
  },
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      ...process.env,
      E2E_SESSION_SECRET: e2eSessionSecret,
      ZEFFY_FAKE: "1",
      ZEFFY_WEBHOOK_SECRET: process.env.ZEFFY_WEBHOOK_SECRET || "e2e-webhook-secret",
    },
  },
  projects: [
    { name: "setup", testMatch: /global\.setup\.ts/, teardown: "teardown" },
    { name: "teardown", testMatch: /global\.teardown\.ts/ },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, dependencies: ["setup"] },
    { name: "mobile", use: { ...devices["Pixel 5"] }, dependencies: ["setup"] },
  ],
});
