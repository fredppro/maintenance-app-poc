import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";
import { validateE2EDatabaseUrl } from "./tests/e2e/test-database";

process.env.BETTER_AUTH_SECRET ??=
  "playwright-e2e-secret-that-is-at-least-thirty-two-chars";
const port = Number(process.env.E2E_PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error("E2E_PORT must be an integer between 1 and 65535.");
}
const baseURL = `http://127.0.0.1:${port}`;
process.env.BETTER_AUTH_URL = baseURL;

const databaseUrl = process.env.E2E_DATABASE_URL;

if (databaseUrl) {
  validateE2EDatabaseUrl(databaseUrl);
}

// Global setup/teardown seed with the owner URL; the app under test runs as the restricted role so
// row-level security is enforced.
const appDatabaseUrl = databaseUrl
  ? (() => {
      const url = new URL(databaseUrl);
      url.username = "maintenance_app_runtime";
      url.password = "maintenance_app_runtime";
      return url.toString();
    })()
  : "";

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    command: `"${process.execPath}" ./node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port ${port}`,
    url: `${baseURL}/en`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATABASE_URL: appDatabaseUrl,
      BETTER_AUTH_SECRET:
        process.env.BETTER_AUTH_SECRET ??
        "playwright-e2e-secret-that-is-at-least-thirty-two-chars",
      BETTER_AUTH_URL: baseURL,
      NODE_ENV: "development",
      PORT: String(port),
    },
  },
});
