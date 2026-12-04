import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  hasEntryThisWeek,
  judgingDutyLine,
  judgingHoldCopy,
  placementsInWeek,
  resolveStickyHolds,
  waveDutyCounter,
} from "@/lib/entry-hold";
import { copy } from "@/lib/i18n";
import {
  entryWeekLabel,
} from "@/lib/season-clock";
import {
  isoWeek,
  judgingWeek,
  judgingWeekHasOpened,
  judgingWeekKey,
  submissionWeek,
  submissionWeekKey,
  weekKey,
} from "@/lib/iso-week";

const fridayClose = new Date("2026-03-07T02:59:59.999Z");
const saturday = new Date("2026-03-07T13:00:00.000Z");
const sunday = new Date("2026-03-09T02:58:00.000Z");
const monday = new Date("2026-03-09T03:05:00.000Z");
const midweek = new Date("2026-03-04T15:00:00.000Z");

describe("F5 closed-week save", () => {
  it("sends a closed ranking to the existing weekClosed sentence", () => {
    const ballot = readFileSync("app/actions/ballot.ts", "utf8");
    const save = ballot.slice(
      ballot.indexOf("export async function saveRanking"),
      ballot.indexOf("export async function undoComparison"),
    );
    expect(save).toContain('outcome === "closed"');
    expect(save).toContain('redirect("/judge/ballot?error=week")');
    const page = readFileSync("app/judge/ballot/page.tsx", "utf8");
    expect(page).toContain('query.error === "week"');
    expect(page).toContain("t.weekClosed");
    expect(copy("en").weekClosed).toBe("Judging for that week closed on Sunday at 23:59 UTC−03.");
    expect(copy("pt").weekClosed).toBe("O julgamento daquela semana fechou no domingo às 23:59 UTC−03.");
    expect(readFileSync("lib/judge-queue.ts", "utf8")).toContain(
      'if (anchor && !sealWeekOpen(anchor.entry, new Date(now))) return "closed";',
    );
  });
});

describe("F3 hasWave uses the judging week", () => {
  const fridayWave = { isoYear: 2026, isoWeek: 10 };

  it("still sees a released Friday wave on Saturday and Sunday", () => {
    expect(submissionWeek(saturday).isoWeek).not.toBe(fridayWave.isoWeek);
    expect(judgingWeek(saturday).isoWeek).toBe(fridayWave.isoWeek);
    expect(judgingWeek(sunday).isoWeek).toBe(fridayWave.isoWeek);
    expect(hasEntryThisWeek([fridayWave], saturday)).toBe(true);
    expect(hasEntryThisWeek([fridayWave], sunday)).toBe(true);
    expect(hasEntryThisWeek([fridayWave], monday)).toBe(false);
    expect(judgingDutyLine({ remaining: 0, waived: false, hasWave: true }, "en")).toBe(
      "3 of 3 — your waves are in the pile",
    );
    expect(judgingDutyLine({ remaining: 0, waived: false, hasWave: true }, "pt")).toBe(
      "3 de 3 — suas ondas entraram na pilha",
    );
    const card = waveDutyCounter({
      ...fridayWave,
      remaining: 0,
      waived: false,
      hasWave: true,
      locale: "en",
      now: saturday,
    });
    expect(card.counter).toBe("3 of 3 — your waves are in the pile");
  });
});

describe("F4 closed week display", () => {
  it("freezes 2 de 3 after the week closes and drops the judge link", () => {
    const card = waveDutyCounter({
      isoYear: 2026,
      isoWeek: 10,
      remaining: 1,
      waived: false,
      hasWave: true,
      locale: "pt",
      now: monday,
    });
    expect(card.closed).toBe(true);
    expect(card.counter).toBe("2 de 3");
    expect(card.label).toBeNull();
    expect(card.counter).not.toBe("0 de 3");

    const english = waveDutyCounter({
      isoYear: 2026,
      isoWeek: 10,
      remaining: 1,
      waived: false,
      hasWave: true,
      locale: "en",
      now: monday,
    });
    expect(english.counter).toBe("2 of 3");
    expect(english.label).toBeNull();

    const waves = readFileSync("app/my-waves/page.tsx", "utf8");
    const judgeNow = waves.slice(waves.indexOf("queue.open > 0"));
    expect(judgeNow).toContain("{t.judgeNow}");
    const enter = readFileSync("app/enter/page.tsx", "utf8");
    const enterNow = enter.slice(enter.indexOf("queue.open > 0"));
    expect(enterNow).toContain("{t.judgeNow}");
    const video = readFileSync("app/videos/[id]/page.tsx", "utf8");
    expect(video).toContain("judgingHasClosed(video.isoYear, video.isoWeek, appNow())");
    expect(video).toContain("t.judgeNow");
  });
});

describe("D duty line follows the draw", () => {
  it("does not show 0 of 3 while that week's ballots cannot be drawn", () => {
    const next = submissionWeek(saturday);
    for (const now of [saturday, sunday]) {
      const card = waveDutyCounter({
        isoYear: next.isoYear,
        isoWeek: next.isoWeek,
        remaining: 3,
        waived: false,
        locale: "en",
        now,
      });
      expect(card.counter).toBe("");
      expect(card.label).toBeNull();
      expect(card.countsFromMonday).toBe(true);
    }
    expect(judgingDutyLine({ remaining: 3, waived: false }, "en")).toBe("0 of 3");
    const open = waveDutyCounter({
      isoYear: 2026,
      isoWeek: 10,
      remaining: 3,
      waived: false,
      locale: "en",
      now: saturday,
    });
    expect(open.counter).toBe("0 of 3");
    expect(open.label).toBe("Held until you judge.");
  });
});

describe("N1 counts from Monday", () => {
  it("shows the Monday sentence only while that wave's judging week has not opened", () => {
    const closed = submissionWeek(new Date("2026-12-04T15:00:00.000Z"));
    const weekdays = [
      new Date("2026-12-07T15:00:00.000Z"),
      new Date("2026-12-08T15:00:00.000Z"),
      new Date("2026-12-09T15:00:00.000Z"),
      new Date("2026-12-10T15:00:00.000Z"),
      new Date("2026-12-11T15:00:00.000Z"),
    ];
    for (const now of weekdays) {
      expect(judgingWeekHasOpened(closed.isoYear, closed.isoWeek, now)).toBe(true);
      expect(hasEntryThisWeek([closed], now)).toBe(false);
      for (const locale of ["en", "pt"] as const) {
        const line = judgingDutyLine(
          { remaining: 3, waived: false, hasWave: false, entries: [closed], now },
          locale,
        );
        expect(line).not.toBe(copy(locale).countsFromMonday);
        expect(line).toBe(locale === "pt" ? "0 de 3" : "0 of 3");
      }
    }

    for (const now of [new Date("2026-12-12T15:00:00.000Z"), new Date("2026-12-13T15:00:00.000Z")]) {
      const fresh = submissionWeek(now);
      expect(judgingWeekHasOpened(fresh.isoYear, fresh.isoWeek, now)).toBe(false);
      expect(hasEntryThisWeek([fresh], now)).toBe(false);
      for (const locale of ["en", "pt"] as const) {
        expect(
          judgingDutyLine({ remaining: 3, waived: false, hasWave: false, entries: [fresh], now }, locale),
        ).toBe(copy(locale).countsFromMonday);
      }
    }
    expect(readFileSync("lib/entry-hold.ts", "utf8")).toContain("!judgingWeekHasOpened(entry.isoYear, entry.isoWeek, now)");
  });
});

describe("E and F seal count", () => {
  it("counts distinct assigned waves and ignores a same-modality seal the draw would not give", () => {
    const at = midweek;
    expect(
      placementsInWeek(
        [
          { sealedAt: at, own: false, entryId: "p1" },
          { sealedAt: new Date(at.getTime() + 1), own: false, entryId: "p1" },
          { sealedAt: new Date(at.getTime() + 2), own: false, entryId: "p2" },
          { sealedAt: new Date(at.getTime() + 3), own: false, entryId: "forged", assigned: false },
        ],
        2026,
        10,
      ),
    ).toBe(2);

    const tube = "tube:OPEN:M";
    const air = "air:OPEN:M";
    const held = resolveStickyHolds({
      ownWaves: [{ id: "a1", createdAt: 1_000, contest: tube }],
      ownContests: [{ contest: tube, createdAt: 1_000 }],
      pool: [
        { id: "p1", createdAt: 500, athleteId: "b", contest: air },
        { id: "p2", createdAt: 600, athleteId: "c", contest: air },
        { id: "forged", createdAt: 700, athleteId: "d", contest: tube },
        { id: "p3", createdAt: 800, athleteId: "e", contest: air },
      ],
      seals: [
        { entryId: "p1", sealedAt: 2_000 },
        { entryId: "p1", sealedAt: 2_001 },
        { entryId: "forged", sealedAt: 2_002, counts: false },
      ],
      judgeAthleteId: "a",
    });
    expect(held.get("a1")).toEqual({ held: true, remaining: 2, waived: false });
    expect(judgingHoldCopy(held.get("a1")!.remaining, "en").counter).toBe("1 of 3");
    expect(judgingHoldCopy(held.get("a1")!.remaining, "pt").counter).toBe("1 de 3");
    expect(readFileSync("lib/entry-hold.ts", "utf8")).toContain("seal.drawn &&");
    expect(readFileSync("lib/entry-hold.ts", "utf8")).toContain("canJudgeEntry({");
  });
});

describe("G wave quota", () => {
  it("counts two waves from the same other athlete as 2", () => {
    // Constitution S1, Art. 17, l.144: placed at least "3 waves of other athletes" that same week.
    // l.146 repeats "judging at least 3 waves of other athletes".
    // The quota is 3 waves of anyone other than the judge, even if two are from the same athlete.
    const at = midweek;
    expect(
      placementsInWeek(
        [
          { sealedAt: at, own: false, entryId: "w1" },
          { sealedAt: new Date(at.getTime() + 1), own: false, entryId: "w2" },
        ],
        2026,
        10,
      ),
    ).toBe(2);

    const tube = "tube:OPEN:M";
    const air = "air:OPEN:M";
    const held = resolveStickyHolds({
      ownWaves: [{ id: "a1", createdAt: 1_000, contest: tube }],
      ownContests: [{ contest: tube, createdAt: 1_000 }],
      pool: [
        { id: "w1", createdAt: 500, athleteId: "b", contest: air },
        { id: "w2", createdAt: 600, athleteId: "b", contest: "pool:OPEN:M" },
        { id: "w3", createdAt: 700, athleteId: "c", contest: air },
        { id: "w4", createdAt: 800, athleteId: "d", contest: air },
      ],
      seals: [
        { entryId: "w1", sealedAt: 2_000 },
        { entryId: "w2", sealedAt: 2_001 },
      ],
      judgeAthleteId: "a",
    });
    expect(held.get("a1")?.remaining).toBe(1);
    expect(judgingHoldCopy(held.get("a1")!.remaining, "en").counter).toBe("2 of 3");
  });
});

describe("H ISO week label at the year boundary", () => {
  const fridayStart = new Date("2027-01-01T03:00:00.000Z");
  const fridayEnd = new Date("2027-01-02T02:59:59.999Z");
  const saturdayOpen = new Date("2027-01-02T03:00:00.000Z");
  const mondayOpen = new Date("2027-01-04T03:00:00.000Z");

  it("labels Friday 2027-01-01 as ISO week 2026-W53 for submission and judging", () => {
    for (const instant of [fridayStart, new Date("2027-01-01T15:00:00.000Z"), fridayEnd]) {
      expect(isoWeek(instant)).toEqual({ isoYear: 2026, isoWeek: 53 });
      expect(submissionWeekKey(instant)).toBe("2026-W53");
      expect(judgingWeekKey(instant)).toBe("2026-W53");
      expect(weekKey(submissionWeek(instant).isoYear, submissionWeek(instant).isoWeek)).toBe("2026-W53");
    }
    expect(submissionWeekKey(saturdayOpen)).toBe("2027-W01");
    expect(judgingWeekKey(saturdayOpen)).toBe("2026-W53");
    expect(judgingWeekKey(mondayOpen)).toBe("2027-W01");
    expect(submissionWeekKey(mondayOpen)).toBe("2027-W01");
    expect(entryWeekLabel(2026, 53, fridayStart)).toBe("2026-W53");
    expect(entryWeekLabel(2026, 53, fridayStart, undefined, "pt")).toBe("2026-W53");

    expect(isoWeek(new Date("2020-12-31T12:00:00.000Z"))).toEqual({ isoYear: 2020, isoWeek: 53 });
    expect(isoWeek(new Date("2021-01-01T12:00:00.000Z"))).toEqual({ isoYear: 2020, isoWeek: 53 });
    expect(isoWeek(new Date("2021-01-04T12:00:00.000Z"))).toEqual({ isoYear: 2021, isoWeek: 1 });
    expect(isoWeek(new Date("2015-01-01T12:00:00.000Z"))).toEqual({ isoYear: 2015, isoWeek: 1 });
    expect(isoWeek(new Date("2016-01-01T12:00:00.000Z"))).toEqual({ isoYear: 2015, isoWeek: 53 });
    expect(isoWeek(fridayClose)).toEqual({ isoYear: 2026, isoWeek: 10 });
  });
});
