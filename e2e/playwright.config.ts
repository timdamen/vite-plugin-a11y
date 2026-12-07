import { randomBytes } from "node:crypto";
import process from "node:process";
import { defineConfig, devices } from "@playwright/test";

/**
 * Vite DevTools only talks to browsers it trusts. Instead of switching that
 * protection off, each run generates a secret, hands it to the playground
 * dev servers (as a pre-approved DevTools auth token) and to the test browser
 * (see tests/fixtures.ts). Workers inherit it through the environment.
 */
const authToken = process.env.A11Y_E2E_AUTH_TOKEN ?? randomBytes(24).toString("hex");
process.env.A11Y_E2E_AUTH_TOKEN = authToken;

const isCI = !!process.env.CI;

/** The playground with default plugin options. */
export const PLAYGROUND_URL = "http://localhost:5187";
/** The playground with `defaultHighlight: true`. */
export const PLAYGROUND_DEFAULT_HIGHLIGHT_URL = "http://localhost:5188";

function playground(url: string, env: Record<string, string> = {}) {
  return {
    // --bypass-lock: Vite+ allows one dev server per project by default, but
    // the tests need two, next to whatever a developer has running.
    command: `vp dev --port ${new URL(url).port} --strictPort --bypass-lock`,
    cwd: "../apps/playground",
    url,
    env: { A11Y_E2E_AUTH_TOKEN: authToken, ...env },
    // Never reuse: a server someone started by hand does not know this run's token.
    reuseExistingServer: false,
    timeout: 60_000,
  };
}

export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  // One dev server is shared by all tests and its dock badge reflects the
  // last focused tab, so tests run one at a time.
  workers: 1,
  fullyParallel: false,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  timeout: 30_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: PLAYGROUND_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
        permissions: ["clipboard-read", "clipboard-write"],
      },
    },
  ],
  webServer: [
    playground(PLAYGROUND_URL),
    playground(PLAYGROUND_DEFAULT_HIGHLIGHT_URL, { A11Y_PLAYGROUND_DEFAULT_HIGHLIGHT: "true" }),
  ],
});
