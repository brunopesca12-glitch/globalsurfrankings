#!/usr/bin/env node
/**
 * Kai 07/12 18:50: staging functions run in gru1 (staging DB is Neon aws-sa-east-1), but production
 * Postgres is aws-us-east-1. vercel.json "regions": ["gru1"] must NEVER reach main.
 * tests/staging-region.test.ts runs this in CI (npm test) with GITHUB_BASE_REF / GITHUB_REF_NAME; it fails on main.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** null when allowed; otherwise the reason CI must fail. */
export function stagingRegionViolation(config, targetBranch) {
  const regions = Array.isArray(config?.regions) ? config.regions : [];
  if (targetBranch === "main" && regions.includes("gru1")) {
    return 'vercel.json has "regions": ["gru1"] (staging-only, PR #183). Remove it before anything targets main: production Postgres is us-east-1.';
  }
  return null;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const target = process.env.GSR_TARGET_BRANCH ?? process.env.GITHUB_BASE_REF ?? process.env.GITHUB_REF_NAME ?? "";
  const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  const violation = stagingRegionViolation(config, target);
  if (violation) {
    console.error(`staging-region guard FAILED (target=${target}): ${violation}`);
    process.exit(1);
  }
  console.log(`staging-region guard ok (target=${target || "unknown"})`);
}
