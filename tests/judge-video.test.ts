import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { rankDragStep, shiftRankKeys } from "@/lib/comparison";
import { judgeVideoDecision, PRIVATE_NO_STORE, type OpenPairBallot } from "@/lib/judge-video";
import { GUARDIAN_VIDEO_LICENSE_VERSION, guardianLicenseCoversEntry } from "@/lib/guardian";
import { LOCAL_INTAKE_BYTES, MAX_UPLOAD_BYTES, SERVER_INTAKE_MAX_BYTES, uploadCeiling, uploadTooLargeMessage } from "@/lib/upload-limit";
import { MAX_VIDEO_BYTES } from "@/lib/video-bytes";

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

  it("lets a judge rewatch a wave on their own list after it is sealed", () => {
    const sealed = { ...open, status: "SEALED" as const };
    const own = judgeVideoDecision({ entryId: "drawn", minor: true, ballots: [sealed] });
    expect(own.status).toBe(200);
    expect(own.log).toBe(true);
    const partner = judgeVideoDecision({ entryId: "paired", minor: true, ballots: [sealed] });
    expect(partner.status).toBe(404);
    expect(partner.log).toBe(false);
  });
});

describe("guardian video license gate", () => {
  it("asks for a new acceptance when the stored license version is missing", () => {
    expect(guardianLicenseCoversEntry(null)).toBe(false);
    expect(guardianLicenseCoversEntry(undefined)).toBe(false);
    expect(guardianLicenseCoversEntry("2026-11-26")).toBe(false);
    expect(guardianLicenseCoversEntry("2026-11-29")).toBe(false);
    expect(guardianLicenseCoversEntry(GUARDIAN_VIDEO_LICENSE_VERSION)).toBe(true);
    expect(GUARDIAN_VIDEO_LICENSE_VERSION).toBe("2026-12-04");
  });
});

describe("upload limit", () => {
  it("uses one size for the page and the server", () => {
    expect(MAX_UPLOAD_BYTES).toBe(2048 * 1024 * 1024);
    expect(MAX_VIDEO_BYTES).toBe(MAX_UPLOAD_BYTES);
    expect(uploadCeiling(true)).toBe(MAX_UPLOAD_BYTES);
    expect(uploadCeiling(false)).toBe(LOCAL_INTAKE_BYTES);
    expect(SERVER_INTAKE_MAX_BYTES).toBe(LOCAL_INTAKE_BYTES);
    expect(uploadTooLargeMessage(LOCAL_INTAKE_BYTES, "en")).toBe("That video is too large. Keep it under 10 MB.");
    expect(uploadTooLargeMessage(LOCAL_INTAKE_BYTES, "pt")).toBe("Esse vídeo é grande demais. Mantenha abaixo de 10 MB.");
    expect(rankDragStep(-36)).toBe(-1);
    expect(rankDragStep(36)).toBe(1);
    expect(rankDragStep(10)).toBe(0);
    expect(shiftRankKeys(["a", "b", "c"], "a", 1)).toEqual(["b", "a", "c"]);
    expect(shiftRankKeys(["a", "b", "c"], "b", -1)).toEqual(["b", "a", "c"]);
    expect(shiftRankKeys(["a", "b", "c"], "b", 1)).toEqual(["a", "c", "b"]);
    expect(shiftRankKeys(["a", "b"], "b", 1)).toEqual(["a", "b"]);
    expect(shiftRankKeys(["a", "b"], "a", -1)).toEqual(["a", "b"]);
    expect(readFileSync("app/judge/ballot/page.tsx", "utf8")).toContain("PlaceBoard");
    expect(readFileSync("app/judge/ballot/page.tsx", "utf8")).toContain("incomingSrc=");
    const ranking = readFileSync("components/RankSet.tsx", "utf8");
    expect(ranking).toContain("setPointerCapture");
    expect(ranking).toContain("{t.better}");
    expect(ranking).toContain("{t.worse}");
    const form = readFileSync("components/Forms.tsx", "utf8");
    expect(form).toContain("disabled={busy || fileBlocked || themes.length === 0}");
    expect(form).toContain("uploadTooLargeMessage(uploadLimit, locale)");
  });
});
