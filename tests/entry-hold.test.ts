import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  agreedDutyPending,
  heldSubmissionIds,
  holdStateForWave,
  judgingDutyLine,
  judgingHoldCopy,
  judgmentsStillRequired,
  NO_WAVES_RELEASED,
  waveHeldForJudging,
  JUDGMENTS_PER_WAVE,
} from "@/lib/entry-hold";
import { decideEntry } from "@/lib/entry-rules";
import { WEEKLY_JUDGING_BALLOTS } from "@/lib/constitution";
import { themeBySlug } from "@/lib/catalogue";
import { dutyStatusLine } from "@/lib/tribunal";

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
    expect(readFileSync("app/judge/ballot/page.tsx", "utf8")).toContain('role="alert"');
    expect(readFileSync("app/judge/ballot/page.tsx", "utf8")).toContain("t.notSaved");
    expect(readFileSync("app/judge/ballot/page.tsx", "utf8")).toContain("t.undoUsed");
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

  it("counts down on my waves and says when the wave is in", () => {
    expect(judgmentsStillRequired(0, 1)).toBe(2);
    expect(judgmentsStillRequired(0, 2)).toBe(1);
    expect(judgmentsStillRequired(0, 3)).toBe(0);
    expect(judgmentsStillRequired(1, 4)).toBe(2);
    expect(judgingHoldCopy(2, "pt")).toEqual({ label: "Retida até julgar.", counter: "Faltam 2." });
    expect(judgingHoldCopy(1, "pt")).toEqual({ label: "Retida até julgar.", counter: "Falta 1." });
    expect(judgingHoldCopy(0, "pt")).toEqual({ label: null, counter: "Sua onda entrou." });
    expect(judgingHoldCopy(2, "en")).toEqual({ label: "Held until you judge.", counter: "2 left." });
    expect(judgingHoldCopy(1, "en")).toEqual({ label: "Held until you judge.", counter: "1 left." });
    expect(judgingHoldCopy(0, "en")).toEqual({ label: null, counter: "Your wave is in." });
    expect(dutyStatusLine(4)).toBe("Complete 4 ballots to keep your entries eligible.");
  });

  it("caps the hold at the waves this surfer can still judge", () => {
    expect(holdStateForWave(0, 0, 0)).toEqual({ held: false, remaining: 0, waived: true });
    expect(holdStateForWave(0, 0, 1)).toEqual({ held: true, remaining: 1, waived: false });
    expect(holdStateForWave(0, 0, 5)).toEqual({ held: true, remaining: 3, waived: false });
    expect(holdStateForWave(1, 0, 4)).toEqual({ held: true, remaining: 4, waived: false });
    expect(holdStateForWave(0, 3, 0)).toEqual({ held: false, remaining: 0, waived: false });
    expect(heldSubmissionIds([{ id: "one" }], 0, 0)).toEqual(new Set());
    expect(heldSubmissionIds([{ id: "one" }], 0, 1)).toEqual(new Set(["one"]));
    expect(agreedDutyPending({ remaining: 0, waived: true, openBallots: 4 })).toBe(0);
    expect(agreedDutyPending({ remaining: 2, waived: false, openBallots: 8 })).toBe(2);
    expect(agreedDutyPending({ remaining: 0, waived: false, openBallots: 5 })).toBe(5);
  });

  it("uses one release sentence in English and Portuguese", () => {
    const profile = readFileSync("app/profile/page.tsx", "utf8");
    const waves = readFileSync("app/my-waves/page.tsx", "utf8");
    const judge = readFileSync("components/DuelStage.tsx", "utf8");
    const ballot = readFileSync("app/judge/ballot/page.tsx", "utf8");
    for (const source of [profile, waves, judge, ballot]) expect(source).toContain("judgingDutyLine");
    expect(judgingDutyLine({ remaining: 0, waived: true }, "en")).toBe(NO_WAVES_RELEASED.en);
    expect(judgingDutyLine({ remaining: 0, waived: true }, "pt")).toBe(NO_WAVES_RELEASED.pt);
    expect(judgingHoldCopy(3, "en", true).counter).toBe(NO_WAVES_RELEASED.en);
    expect(judgingHoldCopy(3, "pt", true).counter).toBe(NO_WAVES_RELEASED.pt);
    expect(judgingDutyLine({ remaining: 3, waived: false }, "en")).toBe(
      "Complete 3 ballots to keep your entries eligible.",
    );
    expect(judgingDutyLine({ remaining: 3, waived: false }, "pt")).toBe(
      "Complete 3 comparações para manter suas inscrições elegíveis.",
    );
    const idle = judge.slice(judge.indexOf('card.kind === "idle"'), judge.indexOf("const leftSrc"));
    expect(idle).toContain("t.noWavesNow");
    expect(idle).not.toContain("SignOutButton");
    expect(idle).not.toContain("min-h-[calc(100dvh-5rem)]");
    expect(idle).toContain("judgingDutyLine");
  });
});
