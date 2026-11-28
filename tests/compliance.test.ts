import { describe, expect, it } from "vitest";
import { UNDERAGE_MESSAGE, meetsMinimumAge } from "@/lib/age";
import { originalRetentionDays, retainUntil } from "@/lib/retention";
import { finalLine, waveJudgeCode } from "@/lib/receipt";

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
    expect(waveJudgeCode("judge", "wave-a")).not.toBe(waveJudgeCode("judge", "wave-b"));
    expect(finalLine(7)).toBe("Judged by 7 qualified judges. Verdict final.");
  });
});
