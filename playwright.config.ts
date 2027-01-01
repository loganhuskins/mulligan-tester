import { defineConfig, devices } from "@playwright/test";
import { checkoutPortDefaults } from "./src/lib/checkout-ports";
import { loadConfig } from "./src/lib/env";

const loaded = loadConfig(process.env, checkoutPortDefaults(process.cwd()));
if (!loaded.ok) throw new Error(loaded.error);
const { e2ePort } = loaded.config;

// The e2e server has its own port, database and build folder so it can run beside `pnpm dev`.
// Set E2E_BASE_URL to run the same suite against an already running App (e.g. the container).
const externalBaseUrl = process.env["E2E_BASE_URL"];
const baseURL = externalBaseUrl ?? `http://localhost:${e2ePort}`;

export default defineConfig({
  testDir: "./e2e",
  // The tests share one database. Run one at a time.
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env["CI"]),
  retries: process.env["CI"] ? 1 : 0,
  reporter: process.env["CI"] ? "github" : "list",
  // Keep a trace and screenshot of every failure, so a one-off failure can be read afterwards.
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  // ast-grep-ignore: glossary-avoided-terms
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // Pixel 5 runs on Chromium.
    { name: "mobile", use: { ...devices["Pixel 5"] } },
  ],
  ...(externalBaseUrl
    ? {}
    : {
        webServer: {
          command: "node scripts/e2e-server.ts",
          url: `${baseURL}/api/health`,
          reuseExistingServer: false,
          timeout: 120_000,
          env: {
            DATABASE_PATH: "./data/e2e.db",
            MTGDECKS_REFRESH: "0",
            NEXT_DIST_DIR: ".next-e2e",
            PORT: String(e2ePort),
            E2E_PORT: String(e2ePort),
          },
        },
      }),
});
