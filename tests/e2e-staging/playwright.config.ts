import { readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * Staging e2e (Kai 07/12 08:47). Gate rule (Bruno via Kai 07/12 08:46): the STAGING gate password
 * is read at runtime from GSR_STAGING_GATE_FILE (a 0600 file under /dev/shm), moved into this
 * process's env, and the file is deleted at once. It is never printed, logged, traced, recorded
 * or written anywhere. Tracing and video stay OFF for every test because every request carries it.
 * There is no bypass header and no app change: the browser answers the site's Basic auth.
 */
const gateFile = process.env.GSR_STAGING_GATE_FILE;
if (gateFile && !process.env.GSR_STAGING_GATE_PASSWORD) {
  try {
    process.env.GSR_STAGING_GATE_PASSWORD = readFileSync(gateFile, "utf8").trim();
  } finally {
    rmSync(gateFile, { force: true });
  }
}

const baseURL = process.env.GSR_E2E_BASE_URL ?? "https://staging.gsr.surf";
if (/^https:\/\/(www\.)?gsr\.surf/i.test(baseURL)) {
  throw new Error("This suite is staging-only. Production is not a target.");
}
const gatePassword = process.env.GSR_STAGING_GATE_PASSWORD ?? "";
const gateUser = process.env.GSR_STAGING_GATE_USER ?? "gsr";
const artifacts = process.env.GSR_E2E_ARTIFACTS ?? path.resolve(__dirname, "../../.e2e-artifacts");

export default defineConfig({
  testDir: __dirname,
  testMatch: /.*\.spec\.ts$/,
  outputDir: path.join(artifacts, "test-output"),
  // After the run: fail if any artifact holds the gate password or gate user (counts only).
  globalTeardown: path.join(__dirname, "global-teardown.ts"),
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 6 * 60_000,
  expect: { timeout: 20_000 },
  // No JSON reporter: it serialises config.use, httpCredentials included, so the gate password would
  // land in the artifacts (found 07/12 in ad-hoc --reporter=json output; count 16). JUnit has no config.
  reporter: [["list"], ["junit", { outputFile: path.join(artifacts, "results.xml") }]],
  use: {
    baseURL,
    httpCredentials: gatePassword ? { username: gateUser, password: gatePassword, send: "always" } : undefined,
    // Run B (07/12 16:12): sign-in/up submits and one reload stalled with no server error logged; the
    // box→staging link is slow (/ranking 5 s, 0.4 MB/s). Fail fast with a clear navigation error.
    navigationTimeout: 90_000,
    trace: "off",
    video: "off",
    screenshot: "off",
    ignoreHTTPSErrors: false,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit-iphone", use: { ...devices["iPhone 13"] } },
  ],
});
