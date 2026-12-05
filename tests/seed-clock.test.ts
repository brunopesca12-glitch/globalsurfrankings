import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { entryInOpenJudgingWeek, judgingWeek } from "@/lib/iso-week";
import { entryVintage } from "@/lib/seasons";
import { saoPauloToday } from "@/lib/age";
import { seedStagingTarget } from "../prisma/seed-clock";

describe("staging seed clock", () => {
  it("lands entries in the judging week and season the queue serves at that instant", () => {
    const samples = [
      new Date("2026-12-15T15:00:00.000Z"),
      new Date("2026-12-07T02:59:59.999Z"),
      new Date("2026-12-07T03:00:00.000Z"),
      new Date("2027-03-02T15:00:00.000Z"),
      new Date("2027-06-15T15:00:00.000Z"),
      new Date("2027-11-15T15:00:00.000Z"),
    ];
    for (const now of samples) {
      const target = seedStagingTarget(now);
      const open = judgingWeek(now);
      expect(target.isoYear).toBe(open.isoYear);
      expect(target.isoWeek).toBe(open.isoWeek);
      expect(entryInOpenJudgingWeek(target, now)).toBe(true);
      expect(target.vintage).toBe(entryVintage(saoPauloToday(now)));
      expect(target.season).toBe(target.vintage === 2026 ? "preseason" : "official");
    }
    expect(seedStagingTarget(new Date("2026-12-15T15:00:00.000Z")).season).toBe("preseason");
    expect(seedStagingTarget(new Date("2027-06-15T15:00:00.000Z")).season).toBe("official");
    expect(seedStagingTarget(new Date("2027-11-15T15:00:00.000Z")).vintage).toBe(2028);
  });

  it("does not pin the seed to 2027-W09", () => {
    const source = readFileSync("prisma/seed.ts", "utf8");
    expect(source).toContain("seedStagingTarget(new Date())");
    expect(source).toContain("staged.isoYear");
    expect(source).toContain("staged.season === \"preseason\" ? preseason : season");
    expect(source).toContain("staged.season === \"preseason\" ? preseasonThemes : themes");
    expect(source).not.toContain("2027-03-02");
    expect(source).not.toContain("2027-W09");
    expect(readFileSync("prisma/seed-guard.ts", "utf8")).toContain("There is no bypass.");
  });
});
