import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { heldSubmissionIds, placementsInWeek, waveDutyCounter } from "@/lib/entry-hold";
import { copy } from "@/lib/i18n";
import { judgingWeekHasOpened, submissionWeek } from "@/lib/iso-week";

const saturday = new Date("2026-03-07T13:00:00.000Z");
const sunday = new Date("2026-03-09T02:58:00.000Z");
const monday = new Date("2026-03-09T03:05:00.000Z");
const fridayAt = new Date("2026-03-07T02:59:59.999Z");

function seals(at: Date, count: number) {
  return Array.from({ length: count }, (_, index) => ({
    sealedAt: new Date(at.getTime() + index * 1000),
    own: false as const,
  }));
}

describe("Saturday wave counter", () => {
  const saturdayWave = submissionWeek(saturday);
  const fridayWave = submissionWeek(fridayAt);
  const weekendSeals = seals(saturday, 2);
  const threeOnSaturday = seals(saturday, 3);
  const threeOnMonday = seals(monday, 3);

  it("shows no duty count until that week's ballots can be drawn, and ignores the previous judging week", () => {
    expect(placementsInWeek(weekendSeals, saturdayWave.isoYear, saturdayWave.isoWeek)).toBe(0);
    expect(placementsInWeek(weekendSeals, fridayWave.isoYear, fridayWave.isoWeek)).toBe(2);
    expect(placementsInWeek(threeOnMonday, fridayWave.isoYear, fridayWave.isoWeek)).toBe(0);

    for (const now of [saturday, sunday]) {
      for (const locale of ["en", "pt"] as const) {
        const card = waveDutyCounter({
          isoYear: saturdayWave.isoYear,
          isoWeek: saturdayWave.isoWeek,
          remaining: 1,
          waived: false,
          locale,
          now,
        });
        expect(card.counter).toBe("");
        expect(card.label).toBeNull();
        expect(card.countsFromMonday).toBe(true);
        expect(judgingWeekHasOpened(saturdayWave.isoYear, saturdayWave.isoWeek, now)).toBe(false);
      }
    }

    const onMonday = waveDutyCounter({
      isoYear: saturdayWave.isoYear,
      isoWeek: saturdayWave.isoWeek,
      remaining: 3,
      waived: false,
      hasWave: true,
      locale: "en",
      now: monday,
    });
    expect(onMonday.counter).toBe("0 of 3");
    expect(onMonday.countsFromMonday).toBe(false);

    const friday = waveDutyCounter({
      isoYear: fridayWave.isoYear,
      isoWeek: fridayWave.isoWeek,
      remaining: 1,
      waived: false,
      locale: "pt",
      now: monday,
    });
    expect(friday.counter).toBe("2 de 3");
    expect(friday.countsFromMonday).toBe(false);
    expect(heldSubmissionIds([{ id: "friday", ...fridayWave }], 2)).toEqual(new Set(["friday"]));
  });

  it("shows the Monday line after three Saturday seals, then drops it once the new week releases the wave", () => {
    expect(placementsInWeek(threeOnSaturday, saturdayWave.isoYear, saturdayWave.isoWeek)).toBe(0);
    const early = waveDutyCounter({
      isoYear: saturdayWave.isoYear,
      isoWeek: saturdayWave.isoWeek,
      remaining: 0,
      waived: false,
      locale: "en",
      now: saturday,
    });
    expect(early.counter).toBe("");
    expect(early.label).toBeNull();
    expect(early.countsFromMonday).toBe(true);
    expect(copy("en").countsFromMonday).toBe("Counts from Monday 00:00 UTC\u221203.");
    expect(copy("pt").countsFromMonday).toBe("Conta a partir de segunda 00:00 UTC\u221203.");

    expect(placementsInWeek(threeOnMonday, saturdayWave.isoYear, saturdayWave.isoWeek)).toBe(3);
    expect(heldSubmissionIds([{ id: "saturday", ...saturdayWave }], 3)).toEqual(new Set());
    const released = waveDutyCounter({
      isoYear: saturdayWave.isoYear,
      isoWeek: saturdayWave.isoWeek,
      remaining: 0,
      waived: false,
      hasWave: true,
      locale: "en",
      now: monday,
    });
    expect(released.counter.startsWith("3 of 3")).toBe(true);
    expect(released.countsFromMonday).toBe(false);
    expect(readFileSync("components/owner/WavesPanel.tsx", "utf8")).toContain("t.countsFromMonday");
  });
});
