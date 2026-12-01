import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { heldSubmissionIds, waveHeldForJudging, JUDGMENTS_PER_WAVE } from "@/lib/entry-hold";
import { decideEntry } from "@/lib/entry-rules";
import { WEEKLY_JUDGING_BALLOTS } from "@/lib/constitution";
import { themeBySlug } from "@/lib/catalogue";

describe("a wave is held until three judgments each", () => {
  it("accepts an entry while the weekly queue is still pending", () => {
    const tube = themeBySlug("best-tube")!;
    expect(WEEKLY_JUDGING_BALLOTS).toBe(8);
    expect(
      decideEntry({
        environment: "OCEAN",
        theme: tube,
        category: "OPEN",
        existingWeeks: [],
        isoYear: 2027,
        isoWeek: 10,
        today: "2027-03-01",
        videoUrl: "https://video.gsr.surf/wave.mp4",
      }).ok,
    ).toBe(true);
    expect(readFileSync("lib/entry-rules.ts", "utf8")).not.toContain('code: "DUTY"');
    expect(readFileSync("app/actions/entry.ts", "utf8")).not.toContain("dutyIsCurrent");
  });

  it("holds a new surfer's wave until three sealed ballots, then releases it", () => {
    const waves = [{ id: "one" }];
    expect(JUDGMENTS_PER_WAVE).toBe(3);
    expect(waveHeldForJudging(0, 0)).toBe(true);
    expect(heldSubmissionIds(waves, 0)).toEqual(new Set(["one"]));
    expect(heldSubmissionIds(waves, 2)).toEqual(new Set(["one"]));
    expect(heldSubmissionIds(waves, 3)).toEqual(new Set());
  });

  it("keeps the second wave held until six judgments", () => {
    const waves = [{ id: "older" }, { id: "newer" }];
    expect([...heldSubmissionIds(waves, 3)]).toEqual(["newer"]);
    expect([...heldSubmissionIds(waves, 5)]).toEqual(["newer"]);
    expect(heldSubmissionIds(waves, 6)).toEqual(new Set());
  });

  it("holds nothing when the surfer has not sent a wave", () => {
    expect(heldSubmissionIds([], 0)).toEqual(new Set());
  });
});
