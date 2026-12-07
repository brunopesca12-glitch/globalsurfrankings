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
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 6 * 60_000,
  expect: { timeout: 20_000 },
  reporter: [["list"], ["json", { outputFile: path.join(artifacts, "results.json") }]],
  use: {
    baseURL,
    httpCredentials: gatePassword ? { username: gateUser, password: gatePassword, send: "always" } : undefined,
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
