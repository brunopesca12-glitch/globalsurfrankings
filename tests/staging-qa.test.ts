import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guardianLinkEligibility, stagingQaOpen, STAGING_GUARDIAN_BANNER } from "@/lib/staging-qa";

const STAGING_HOST = "ep-orange-dew-b6z9j578-pooler.c-2.sa-east-1.aws.neon.tech";
const ok = {
  VERCEL_ENV: "preview",
  VERCEL_GIT_COMMIT_REF: "staging",
  DATABASE_URL: `postgresql://u:p@${STAGING_HOST}/db`,
  GSR_SEED_ALLOWED_HOSTS: `ep-orange-dew-b6z9j578.c-2.sa-east-1.aws.neon.tech,${STAGING_HOST}`,
};

describe("stagingQaOpen", () => {
  it("opens only when all locks hold", () => {
    expect(stagingQaOpen(ok)).toBe(true);
  });
  it("closes on production or any other environment", () => {
    expect(stagingQaOpen({ ...ok, VERCEL_ENV: "production" })).toBe(false);
    expect(stagingQaOpen({ ...ok, VERCEL_ENV: undefined })).toBe(false);
  });
  it("closes on any branch other than staging", () => {
    expect(stagingQaOpen({ ...ok, VERCEL_GIT_COMMIT_REF: "main" })).toBe(false);
  });
  it("closes when the database host is not listed", () => {
    expect(stagingQaOpen({ ...ok, GSR_SEED_ALLOWED_HOSTS: "" })).toBe(false);
    expect(stagingQaOpen({ ...ok, DATABASE_URL: "postgresql://u:p@other.host/db" })).toBe(false);
    expect(stagingQaOpen({ ...ok, DATABASE_URL: "not a url" })).toBe(false);
  });
  it("closes on the production database host even if listed", () => {
    const prod = "ep-broad-dust-au31jsy6-pooler.c-10.us-east-1.aws.neon.tech";
    expect(stagingQaOpen({ ...ok, DATABASE_URL: `postgresql://u:p@${prod}/db`, GSR_SEED_ALLOWED_HOSTS: prod })).toBe(false);
    expect(stagingQaOpen({ ...ok, PREVIEW_DATABASE_URL: `postgresql://u:p@${prod}/db` })).toBe(false);
  });
});

describe("guardianLinkEligibility", () => {
  it("shows links only to a pending account with a guardian", () => {
    expect(guardianLinkEligibility({ accountStatus: "PENDING_GUARDIAN", hasGuardian: true })).toBe("eligible");
    expect(guardianLinkEligibility({ accountStatus: "ACTIVE", hasGuardian: true })).toBe("not-pending");
    expect(guardianLinkEligibility({ accountStatus: "PENDING_GUARDIAN", hasGuardian: false })).toBe("no-guardian");
    expect(guardianLinkEligibility(null)).toBe("signed-out");
  });
});

describe("staging guardian page", () => {
  const page = readFileSync("app/staging/guardian-link/page.tsx", "utf8");
  const helper = readFileSync("lib/guardian-links.ts", "utf8");
  it("keeps the verbatim banner", () => {
    expect(STAGING_GUARDIAN_BANNER).toBe("Staging only — substitui o e-mail ao responsável");
  });
  it("checks the locks before anything else and never logs or stores the link", () => {
    expect(page.indexOf("if (!stagingQaOpen(process.env)) notFound();")).toBeGreaterThan(-1);
    expect(page.indexOf("notFound()")).toBeLessThan(page.indexOf("await auth()"));
    for (const source of [page, helper]) {
      expect(source).not.toMatch(/console\.|emailOutbox|writeFile/);
    }
  });
  it("is not a gate exception", () => {
    expect(readFileSync("lib/site-gate.ts", "utf8")).not.toContain("/staging");
  });
});
