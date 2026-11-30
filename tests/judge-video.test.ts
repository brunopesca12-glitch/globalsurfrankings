import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { judgeVideoDecision, PRIVATE_NO_STORE, type OpenPairBallot } from "@/lib/judge-video";
import { guardianLicenseCoversEntry } from "@/lib/guardian";

const open: OpenPairBallot = {
  status: "OPEN",
  entryId: "drawn",
  boardEntryIds: ["a", "paired", "c"],
  lo: 0,
  hi: 3,
};

describe("judge video access", () => {
  it("refuses a minor wave that is only in the same division, and does not log it", () => {
    const decision = judgeVideoDecision({ entryId: "other-minor", minor: true, ballots: [open] });
    expect(decision.status).toBe(404);
    expect(decision.log).toBe(false);
    expect(decision.headers).toEqual(PRIVATE_NO_STORE);
  });

  it("allows the assigned open pair and logs a minor", () => {
    const drawn = judgeVideoDecision({ entryId: "drawn", minor: true, ballots: [open] });
    expect(drawn.status).toBe(200);
    expect(drawn.log).toBe(true);
    const paired = judgeVideoDecision({ entryId: "paired", minor: true, ballots: [open] });
    expect(paired.status).toBe(200);
    expect(paired.log).toBe(true);
  });

  it("allows an assigned adult wave without logging", () => {
    const decision = judgeVideoDecision({ entryId: "drawn", minor: false, ballots: [open] });
    expect(decision.status).toBe(200);
    expect(decision.log).toBe(false);
  });

  it("refuses the wave after the pair is closed", () => {
    const decision = judgeVideoDecision({
      entryId: "drawn",
      minor: true,
      ballots: [{ ...open, status: "SEALED" }],
    });
    expect(decision.status).toBe(404);
    expect(decision.log).toBe(false);
  });
});

describe("guardian video license gate", () => {
  it("asks for a new acceptance when the stored license version is missing", () => {
    expect(guardianLicenseCoversEntry(null)).toBe(false);
    expect(guardianLicenseCoversEntry(undefined)).toBe(false);
    expect(guardianLicenseCoversEntry("2026-11-26")).toBe(false);
    expect(guardianLicenseCoversEntry("2026-11-29")).toBe(true);
  });
});

describe("upload form", () => {
  it("does not refuse a file for size", () => {
    const form = readFileSync("components/Forms.tsx", "utf8");
    expect(form).toContain("disabled={busy || themes.length === 0}");
    expect(form).not.toContain("uploadTooLargeMessage");
    expect(form).not.toContain("fileBlocked");
    expect(form).toContain("t.badVideoType");
  });
});
