import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * LOCAL ONLY. The desktop placement screen against `next start` on this machine, with a
 * throwaway Postgres filled by tests/e2e-local/fixture-large-stack.ts. Never staging, never
 * production: the base URL must be http://127.0.0.1 or http://localhost.
 * JUnit reporter only (no JSON reporter). Trace, video and automatic screenshots off.
 */
const baseURL = process.env.GD64_BASE_URL ?? "http://127.0.0.1:4761";
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(baseURL)) throw new Error("e2e-local runs only against a local server");
const out = process.env.GD64_ARTIFACTS ?? path.join(__dirname, "..", "..", "test-results", "e2e-local");

export default defineConfig({
  testDir: __dirname,
  outputDir: path.join(out, "test-output"),
  workers: 1,
  retries: 0,
  timeout: 300_000,
  reporter: [["list"], ["junit", { outputFile: path.join(out, "results.xml") }]],
  use: { baseURL, trace: "off", video: "off", screenshot: "off" },
  projects: [{ name: "desktop-chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
});
