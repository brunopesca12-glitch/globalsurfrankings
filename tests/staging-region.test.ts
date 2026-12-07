import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { stagingRegionViolation } from "../scripts/guard-staging-region.mjs";

/**
 * STAGING ONLY (Kai 07/12 18:32 c, 18:50). Staging Postgres is Neon aws-sa-east-1 and staging Blob is gru1,
 * so staging functions run in gru1. Production Postgres is aws-us-east-1: "regions": ["gru1"] must be
 * excluded from every staging→main train. CI fails if it is present on a branch or PR targeting main:
 * GitHub Actions sets GITHUB_BASE_REF (pull_request) / GITHUB_REF_NAME (push) for every step, including `npm test`.
 */
describe("staging region guard", () => {
  const script = path.join(process.cwd(), "scripts/guard-staging-region.mjs");

  it("allows gru1 on staging and refuses it when the target is main", () => {
    expect(stagingRegionViolation({ regions: ["gru1"] }, "staging")).toBeNull();
    expect(stagingRegionViolation({ regions: ["gru1"] }, "main")).toMatch(/gru1/);
    expect(stagingRegionViolation({ crons: [] }, "main")).toBeNull();
    expect(stagingRegionViolation({ regions: ["iad1"] }, "main")).toBeNull();
  });

  it("fails CI when this vercel.json carries gru1 and the change targets main", () => {
    const config = JSON.parse(readFileSync(path.join(process.cwd(), "vercel.json"), "utf8"));
    const target = process.env.GITHUB_BASE_REF || process.env.GITHUB_REF_NAME || "";
    expect(stagingRegionViolation(config, target)).toBeNull();
  });

  it("the guard script exits non-zero for main and zero for staging with this vercel.json", () => {
    const config = JSON.parse(readFileSync(path.join(process.cwd(), "vercel.json"), "utf8")) as { regions?: string[] };
    const run = (target: string) => {
      try {
        execFileSync(process.execPath, [script], { env: { ...process.env, GSR_TARGET_BRANCH: target }, stdio: "pipe" });
        return 0;
      } catch (error) {
        return (error as { status?: number }).status ?? 1;
      }
    };
    expect(run("staging")).toBe(0);
    expect(run("main")).toBe(config.regions?.includes("gru1") ? 1 : 0);
  });
});
