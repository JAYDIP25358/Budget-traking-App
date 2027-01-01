import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? "dot" : "list",
  use: {
    baseURL: "http://localhost:3100",
    trace: "on-first-retry",
    acceptDownloads: true,
  },
  webServer: {
    command: "npx tsx server.ts",
    url: "http://localhost:3100/api/health",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: {
      PORT: "3100",
      DISABLE_HMR: "true",
      GEMINI_API_KEY: "",
      PULSELEDGER_DB_PATH: "/tmp/pulseledger-e2e.sqlite",
      SESSION_SECRET: "playwright-e2e-session-secret-0123456789",
    },
  },
});
