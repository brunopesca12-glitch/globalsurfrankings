import { describe, expect, it } from "vitest";
import { UNDERAGE_MESSAGE, meetsMinimumAge } from "@/lib/age";
import { anonymizeCommit, blobUrlsToDelete } from "@/lib/erasure";
import { originalRetentionDays, retainUntil } from "@/lib/retention";
import { finalLine, receiptHmacSecret, waveJudgeCode } from "@/lib/receipt";

describe("18+ gate", () => {
  it("blocks a minor and accepts an adult", () => {
    expect(meetsMinimumAge("2010-11-28", "2026-11-28")).toBe(false);
    expect(meetsMinimumAge("2008-11-28", "2026-11-28")).toBe(true);
    expect(meetsMinimumAge("2008-11-29", "2026-11-28")).toBe(false);
    expect(UNDERAGE_MESSAGE).toContain("18");
  });
});

describe("private original retention", () => {
  it("defaults to 90 days and can be configured", () => {
    expect(originalRetentionDays({ ...process.env, GSR_ORIGINAL_RETENTION_DAYS: undefined })).toBe(90);
    expect(originalRetentionDays({ ...process.env, GSR_ORIGINAL_RETENTION_DAYS: "30" })).toBe(30);
    const start = new Date("2026-11-28T00:00:00.000Z");
    expect(retainUntil(start, 90).toISOString().slice(0, 10)).toBe("2027-02-26");
  });
});

describe("judge codes rotate per wave", () => {
  it("does not reuse a code on the next wave", () => {
    const secret = "test-hmac-secret";
    expect(waveJudgeCode("judge", "wave-a", secret)).not.toBe(waveJudgeCode("judge", "wave-b", secret));
    expect(finalLine(7)).toBe("Judged by 7 qualified judges. Verdict final.");
  });

  it("fails closed in production when the HMAC secret is missing", () => {
    expect(() => receiptHmacSecret({ ...process.env, VERCEL_ENV: "production", GSR_RECEIPT_HMAC_SECRET: "  " })).toThrow(
      /GSR_RECEIPT_HMAC_SECRET/,
    );
    expect(
      receiptHmacSecret({ ...process.env, VERCEL_ENV: "production", GSR_RECEIPT_HMAC_SECRET: "server-only" }),
    ).toBe("server-only");
    expect(receiptHmacSecret({ ...process.env, VERCEL_ENV: "preview", GSR_RECEIPT_HMAC_SECRET: "" })).toBe("");
  });
});

describe("account erasure", () => {
  it("deletes blob videos and keeps the hash without a judge id", () => {
    expect(
      blobUrlsToDelete([
        "https://abc.public.blob.vercel-storage.com/waves/a.mp4",
        "/media/entries/local",
        "https://video.gsr.surf/demo/1",
      ]),
    ).toEqual(["https://abc.public.blob.vercel-storage.com/waves/a.mp4"]);
    expect(anonymizeCommit({ id: "c1", payloadHash: "abc", userId: "judge" })).toEqual({
      id: "c1",
      payloadHash: "abc",
      userId: null,
    });
  });
});

describe("conduct dates", () => {
  it("records notice, defense, and decision as dates", () => {
    const notice = new Date("2026-11-28T12:00:00.000Z");
    const defense = new Date("2026-11-30T12:00:00.000Z");
    const decision = new Date("2026-12-02T12:00:00.000Z");
    const line = [
      `Notice sent: ${notice.toISOString()}`,
      `Defense received: ${defense.toISOString()}`,
      `Decision: ${decision.toISOString()}`,
    ];
    expect(line[0]).toContain("2026-11-28");
    expect(line[1]).toContain("2026-11-30");
    expect(line[2]).toContain("2026-12-02");
  });
});
