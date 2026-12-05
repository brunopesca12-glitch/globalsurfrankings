import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  agreedDutyPending,
  heldSubmissionIds,
  holdStateForWeek,
  hasEntryThisWeek,
  judgingDutyLine,
  judgingHoldCopy,
  NO_WAVES_RELEASED,
  placementsInWeek,
  isDutyPoolWave,
  dutyPoolAvailability,
  resolveStickyHolds,
  summarizeDuty,
  WEEKLY_DUTY,
  weekHeldForJudging,
} from "@/lib/entry-hold";
import { judgingWeek, sealWeekOpen, submissionWeek, weekKey } from "@/lib/iso-week";
import { decideEntry } from "@/lib/entry-rules";
import { WEEKLY_JUDGING_BALLOTS } from "@/lib/constitution";
import { themeBySlug } from "@/lib/catalogue";
import { dutyStatusLine } from "@/lib/tribunal";

describe("a competition week is held until three placements", () => {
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

  it("holds one wave until three placements, then lets it in", () => {
    const waves = [{ id: "one", isoYear: 2026, isoWeek: 10 }];
    expect(WEEKLY_DUTY).toBe(3);
    expect(weekHeldForJudging(0)).toBe(true);
    expect(weekHeldForJudging(3)).toBe(false);
    expect(heldSubmissionIds(waves, 0)).toEqual(new Set(["one"]));
    expect(heldSubmissionIds(waves, 2)).toEqual(new Set(["one"]));
    expect(heldSubmissionIds(waves, 3)).toEqual(new Set());
  });

  it("lets both waves from the same week in after three placements total", () => {
    const waves = [
      { id: "older", isoYear: 2026, isoWeek: 10 },
      { id: "newer", isoYear: 2026, isoWeek: 10 },
    ];
    expect(heldSubmissionIds(waves, 2)).toEqual(new Set(["older", "newer"]));
    expect(heldSubmissionIds(waves, 3)).toEqual(new Set());
    expect(heldSubmissionIds(waves, 6)).toEqual(new Set());
  });

  it("does not count a previous week's placements after Friday 23:59:59 UTC−03", () => {
    const friday = new Date("2026-03-07T02:59:59.999Z");
    const saturday = new Date("2026-03-07T03:00:00.000Z");
    const before = submissionWeek(friday);
    const after = submissionWeek(saturday);
    expect(weekKey(before.isoYear, before.isoWeek)).not.toBe(weekKey(after.isoYear, after.isoWeek));
    const previous = [
      { sealedAt: friday, own: false },
      { sealedAt: new Date(friday.getTime() - 60_000), own: false },
      { sealedAt: new Date(friday.getTime() - 120_000), own: false },
    ];
    expect(placementsInWeek(previous, after.isoYear, after.isoWeek)).toBe(0);
    expect(placementsInWeek(previous, before.isoYear, before.isoWeek)).toBe(3);
    const own = [{ sealedAt: saturday, own: true }, { sealedAt: saturday, own: true }, { sealedAt: saturday, own: true }];
    expect(placementsInWeek(own, after.isoYear, after.isoWeek)).toBe(0);
    const later = [0, 1, 2].map((minutes) => ({
      sealedAt: new Date(saturday.getTime() + minutes * 60_000),
      own: false,
    }));
    // Saturday seals belong to the judging week that is still open, not the next submission week.
    expect(placementsInWeek(later, after.isoYear, after.isoWeek)).toBe(0);
    expect(placementsInWeek(later, before.isoYear, before.isoWeek)).toBe(3);
    const wave = { id: "saturday", isoYear: after.isoYear, isoWeek: after.isoWeek };
    expect(heldSubmissionIds([wave], placementsInWeek(previous, after.isoYear, after.isoWeek))).toEqual(new Set(["saturday"]));
    expect(heldSubmissionIds([wave], placementsInWeek(later, after.isoYear, after.isoWeek))).toEqual(new Set(["saturday"]));
    const fridayWave = { id: "friday", isoYear: before.isoYear, isoWeek: before.isoWeek };
    expect(heldSubmissionIds([fridayWave], placementsInWeek(later, before.isoYear, before.isoWeek))).toEqual(new Set());
  });

  it("releases a Friday wave from Saturday and Sunday seals, and not from Monday", () => {
    const saturday = new Date("2026-03-07T13:00:00.000Z");
    const sunday = new Date("2026-03-09T02:58:00.000Z");
    const monday = new Date("2026-03-09T03:05:00.000Z");
    expect(weekKey(judgingWeek(saturday).isoYear, judgingWeek(saturday).isoWeek)).toBe("2026-W10");
    expect(weekKey(judgingWeek(sunday).isoYear, judgingWeek(sunday).isoWeek)).toBe("2026-W10");
    expect(weekKey(judgingWeek(monday).isoYear, judgingWeek(monday).isoWeek)).toBe("2026-W11");
    const fridayWave = { id: "friday", isoYear: 2026, isoWeek: 10 };
    const saturdayWave = { id: "saturday-entry", isoYear: 2026, isoWeek: 11 };
    const three = (at: Date) => [0, 1, 2].map((index) => ({ sealedAt: new Date(at.getTime() + index * 1000), own: false }));

    expect(placementsInWeek(three(saturday), 2026, 10)).toBe(3);
    expect(heldSubmissionIds([fridayWave], placementsInWeek(three(saturday), 2026, 10))).toEqual(new Set());
    expect(placementsInWeek(three(sunday), 2026, 10)).toBe(3);
    expect(heldSubmissionIds([fridayWave], placementsInWeek(three(sunday), 2026, 10))).toEqual(new Set());

    expect(placementsInWeek(three(monday), 2026, 10)).toBe(0);
    expect(heldSubmissionIds([fridayWave], placementsInWeek(three(monday), 2026, 10))).toEqual(new Set(["friday"]));
    expect(placementsInWeek(three(monday), 2026, 11)).toBe(3);
    expect(heldSubmissionIds([saturdayWave], placementsInWeek(three(monday), 2026, 11))).toEqual(new Set());
    expect(
      heldSubmissionIds(
        [fridayWave, saturdayWave],
        new Map([
          ["2026-W10", 0],
          ["2026-W11", 3],
        ]),
      ),
    ).toEqual(new Set(["friday"]));

    expect(placementsInWeek(three(saturday), 2026, 11)).toBe(0);
    expect(heldSubmissionIds([saturdayWave], placementsInWeek(three(saturday), 2026, 11))).toEqual(new Set(["saturday-entry"]));
    expect(sealWeekOpen(fridayWave, saturday)).toBe(true);
    expect(sealWeekOpen(fridayWave, sunday)).toBe(true);
    expect(sealWeekOpen(fridayWave, monday)).toBe(false);
    expect(sealWeekOpen(saturdayWave, monday)).toBe(true);
    const queue = readFileSync("lib/judge-queue.ts", "utf8");
    expect(queue).toContain("if (sealed && !sealWeekOpen(ballot.entry, new Date(now))) return \"closed\";");
    expect(queue).toContain("if (!sealWeekOpen(ballot.entry, new Date(now))) return \"closed\";");
    expect(queue).toContain("if (!sealWeekOpen(ballot.entry, new Date(now))) continue;");
    expect(readFileSync("lib/entry-hold.ts", "utf8")).toContain("[d]");
    expect(readFileSync("lib/entry-hold.ts", "utf8")).toContain("No one is required to do the impossible.");
  });

  it("holds nothing when the surfer has not sent a wave", () => {
    expect(heldSubmissionIds([], 0)).toEqual(new Set());
  });

  it("counts the weekly placements on my waves", () => {
    expect(judgingHoldCopy(2, "pt")).toEqual({ label: "Retida até julgar.", counter: "1 de 3" });
    expect(judgingHoldCopy(1, "pt")).toEqual({ label: "Retida até julgar.", counter: "2 de 3" });
    expect(judgingHoldCopy(0, "pt")).toEqual({ label: null, counter: "3 de 3 — sua onda entrou" });
    expect(judgingHoldCopy(2, "en")).toEqual({ label: "Held until you judge.", counter: "1 of 3" });
    expect(judgingHoldCopy(1, "en")).toEqual({ label: "Held until you judge.", counter: "2 of 3" });
    expect(judgingHoldCopy(0, "en")).toEqual({ label: null, counter: "3 of 3 — your wave is in" });
    expect(dutyStatusLine(0)).toBe("3 of 3 — your wave is in");
    expect(dutyStatusLine(2)).toBe("1 of 3");
  });

  it("drops the pile phrase when this week has no wave", () => {
    expect(judgingHoldCopy(0, "en", false, false)).toEqual({ label: null, counter: "3 of 3" });
    expect(judgingHoldCopy(0, "pt", false, false)).toEqual({ label: null, counter: "3 de 3" });
    expect(judgingHoldCopy(0, "en", false, true).counter).toBe("3 of 3 — your wave is in");
    expect(judgingHoldCopy(0, "pt", false, true).counter).toBe("3 de 3 — sua onda entrou");
    expect(judgingDutyLine({ remaining: 0, waived: false, hasWave: false }, "en")).toBe("0 of 3");
    expect(judgingDutyLine({ remaining: 0, waived: false, hasWave: false }, "pt")).toBe("0 de 3");
    expect(judgingDutyLine({ remaining: 0, waived: false, hasWave: false, sealed: 2 }, "en")).toBe("2 of 3");
    expect(judgingDutyLine({ remaining: 0, waived: false, hasWave: true }, "en")).toBe("3 of 3 — your wave is in");
    expect(judgingDutyLine({ remaining: 0, waived: false, hasWave: true }, "pt")).toBe("3 de 3 — sua onda entrou");
    expect(judgingDutyLine({ remaining: 1, waived: false, hasWave: false }, "en")).toBe("2 of 3");
    const now = new Date("2026-12-02T15:00:00.000Z");
    const week = submissionWeek(now);
    expect(hasEntryThisWeek([{ isoYear: week.isoYear, isoWeek: week.isoWeek }], now)).toBe(true);
    expect(hasEntryThisWeek([], now)).toBe(false);
    expect(hasEntryThisWeek([{ isoYear: 1999, isoWeek: 1 }], now)).toBe(false);
    const profile = readFileSync("app/profile/page.tsx", "utf8");
    const waves = readFileSync("app/my-waves/page.tsx", "utf8");
    expect(profile).toContain("hasEntryThisWeek(athlete.entries)");
    expect(waves).toContain("hasEntryThisWeek(athlete.entries)");
    expect(waves).toContain("waveDutyCounter(");
  });

  it("caps the hold at the waves this surfer can still judge", () => {
    expect(holdStateForWeek(0, 0)).toEqual({ held: false, remaining: 0, waived: true });
    expect(holdStateForWeek(0, 1)).toEqual({ held: true, remaining: 1, waived: false });
    expect(holdStateForWeek(0, 5)).toEqual({ held: true, remaining: 3, waived: false });
    expect(holdStateForWeek(3, 0)).toEqual({ held: false, remaining: 0, waived: false });
    expect(heldSubmissionIds([{ id: "one", isoYear: 2026, isoWeek: 10 }], 0, 0)).toEqual(new Set());
    expect(heldSubmissionIds([{ id: "one", isoYear: 2026, isoWeek: 10 }], 0, 1)).toEqual(new Set(["one"]));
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
    expect(judgingDutyLine({ remaining: 3, waived: false }, "en")).toBe("0 of 3");
    expect(judgingDutyLine({ remaining: 3, waived: false }, "pt")).toBe("0 de 3");
    const idle = judge.slice(judge.indexOf('card.kind === "idle"'), judge.indexOf("const leftSrc"));
    expect(idle).toContain("t.noWavesNow");
    expect(idle).not.toContain("SignOutButton");
    expect(idle).not.toContain("min-h-[calc(100dvh-5rem)]");
    expect(idle).toContain("judgingDutyLine");
    for (const source of [profile, waves, judge, ballot]) {
      expect(source).toMatch(/judgingDutyLine\(\{[^)]*hasWave/);
    }
  });

  it("keeps a released wave released when judgeable waves arrive", () => {
    const tube = "tube:OPEN:M";
    const air = "air:OPEN:M";
    const released = resolveStickyHolds({
      ownWaves: [{ id: "a1", createdAt: 1_000, contest: tube }],
      ownContests: [{ contest: tube, createdAt: 1_000 }],
      pool: [
        { id: "p1", createdAt: 2_000, athleteId: "b", contest: air },
        { id: "p2", createdAt: 3_000, athleteId: "c", contest: air },
      ],
      seals: [],
      judgeAthleteId: "a",
    });
    const a1 = released.get("a1");
    expect(a1).toEqual({ held: false, remaining: 0, waived: false });
    expect(judgingHoldCopy(a1!.remaining, "en", a1!.waived).counter).toBe("3 of 3 — your wave is in");
    expect(judgingHoldCopy(a1!.remaining, "pt", a1!.waived).counter).toBe("3 de 3 — sua onda entrou");

    const stillEmpty = resolveStickyHolds({
      ownWaves: [{ id: "a1", createdAt: 1_000, contest: tube }],
      ownContests: [{ contest: tube, createdAt: 1_000 }],
      pool: [],
      seals: [],
      judgeAthleteId: "a",
    });
    expect(stillEmpty.get("a1")).toEqual({ held: false, remaining: 0, waived: true });

    const judged = resolveStickyHolds({
      ownWaves: [{ id: "a1", createdAt: 1_000, contest: tube }],
      ownContests: [{ contest: tube, createdAt: 1_000 }],
      pool: [
        { id: "p1", createdAt: 500, athleteId: "b", contest: air },
        { id: "p2", createdAt: 600, athleteId: "c", contest: air },
        { id: "p3", createdAt: 700, athleteId: "d", contest: air },
        { id: "p4", createdAt: 5_000, athleteId: "e", contest: air },
        { id: "p5", createdAt: 6_000, athleteId: "f", contest: air },
      ],
      seals: [
        { entryId: "p1", sealedAt: 2_000 },
        { entryId: "p2", sealedAt: 3_000 },
        { entryId: "p3", sealedAt: 4_000 },
      ],
      judgeAthleteId: "a",
    });
    expect(judged.get("a1")).toEqual({ held: false, remaining: 0, waived: false });

    const later = resolveStickyHolds({
      ownWaves: [
        { id: "a1", createdAt: 1_000, contest: tube },
        { id: "a2", createdAt: 4_000, contest: "barrel:OPEN:M" },
      ],
      ownContests: [
        { contest: tube, createdAt: 1_000 },
        { contest: "barrel:OPEN:M", createdAt: 4_000 },
      ],
      pool: [
        { id: "p1", createdAt: 2_000, athleteId: "b", contest: air },
        { id: "p2", createdAt: 3_000, athleteId: "c", contest: air },
        { id: "q1", createdAt: 3_500, athleteId: "d", contest: "barrel:OPEN:M" },
      ],
      seals: [],
      judgeAthleteId: "a",
    });
    expect(later.get("a1")).toEqual({ held: false, remaining: 0, waived: false });
    expect(later.get("a2")).toEqual({ held: true, remaining: 2, waived: false });
  });

  it("does not release both waves when the surfer enters the only judgeable modality", () => {
    const tube = "tube:OPEN:M";
    const air = "air:OPEN:M";
    const states = resolveStickyHolds({
      ownWaves: [
        { id: "a1", createdAt: 2_000, contest: tube },
        { id: "a2", createdAt: 3_000, contest: air },
      ],
      ownContests: [
        { contest: tube, createdAt: 2_000 },
        { contest: air, createdAt: 3_000 },
      ],
      pool: [
        { id: "b1", createdAt: 1_000, athleteId: "b", contest: air },
        { id: "a1", createdAt: 2_000, athleteId: "a", contest: tube },
        { id: "a2", createdAt: 3_000, athleteId: "a", contest: air },
      ],
      seals: [],
      judgeAthleteId: "a",
    });
    expect(states.get("a1")).toEqual({ held: true, remaining: 1, waived: false });
    expect(states.get("a2")).toEqual({ held: true, remaining: 1, waived: false });
    expect(judgingHoldCopy(1, "en").counter).toBe("2 of 3");

    const sameContest = resolveStickyHolds({
      ownWaves: [{ id: "a1", createdAt: 2_000, contest: tube }],
      ownContests: [{ contest: tube, createdAt: 2_000 }],
      pool: [
        { id: "b1", createdAt: 1_000, athleteId: "b", contest: tube },
        { id: "a1", createdAt: 2_000, athleteId: "a", contest: tube },
      ],
      seals: [],
      judgeAthleteId: "a",
    });
    expect(sameContest.get("a1")).toEqual({ held: false, remaining: 0, waived: true });
  });

  it("treats a seal at epoch 0, the stand-in for a null sealedAt, as already sealed", () => {
    const tube = "tube:OPEN:M";
    const air = "air:OPEN:M";
    const early = {
      ownWaves: [{ id: "a1", createdAt: 3_000, contest: tube }],
      ownContests: [{ contest: tube, createdAt: 3_000 }],
      pool: [
        { id: "p1", createdAt: 1_000, athleteId: "b", contest: air },
        { id: "p2", createdAt: 4_000, athleteId: "c", contest: air },
        { id: "p3", createdAt: 5_000, athleteId: "d", contest: air },
      ],
      judgeAthleteId: "a",
    };
    // loadStickyHoldStates stores ballot.sealedAt?.getTime() ?? 0 (lib/entry-hold.ts).
    const missingTimestamp = resolveStickyHolds({
      ...early,
      seals: [{ entryId: "p1", sealedAt: 0 }],
    });
    expect(missingTimestamp.get("a1")).toEqual({ held: false, remaining: 0, waived: false });

    const datedAfter = resolveStickyHolds({
      ...early,
      seals: [{ entryId: "p1", sealedAt: 6_000 }],
    });
    expect(datedAfter.get("a1")).toEqual({ held: true, remaining: 2, waived: false });
  });
});

describe("the judging-duty pool uses the same guardian rule as the queue", () => {
  const today = "2026-12-05";
  const adult = { birthDate: new Date("2000-01-15T00:00:00.000Z"), user: { guardianConsents: [] } };
  const activeMinor = {
    birthDate: new Date("2012-06-01T00:00:00.000Z"),
    user: { guardianConsents: [{ id: "consent-1" }] },
  };
  const revokedMinor = { birthDate: new Date("2012-06-01T00:00:00.000Z"), user: { guardianConsents: [] } };

  function dutyForPool(
    pool: { id: string; createdAt: number; athleteId: string; contest: string }[],
  ): { remaining: number; waived: boolean } {
    const states = resolveStickyHolds({
      ownWaves: [{ id: "mine", createdAt: 1_000, contest: "tube:OPEN:M" }],
      ownContests: [{ contest: "tube:OPEN:M", createdAt: 1_000 }],
      pool,
      seals: [],
      judgeAthleteId: "judge",
    });
    return summarizeDuty(states.values());
  }

  it("a judge whose only remaining waves belong to a revoked minor shows no pending duty", () => {
    expect(isDutyPoolWave(revokedMinor, today)).toBe(false);
    const submitted = [
      { id: "revoked", createdAt: 500, athleteId: "minor", contest: "air:OPEN:M", athlete: revokedMinor },
    ];
    const pool = submitted
      .filter((row) => isDutyPoolWave(row.athlete, today))
      .map((row) => ({ id: row.id, createdAt: row.createdAt, athleteId: row.athleteId, contest: row.contest }));
    expect(dutyForPool(pool)).toEqual({ remaining: 0, waived: true });
  });

  it("an adult wave still counts toward the duty pool", () => {
    expect(isDutyPoolWave(adult, today)).toBe(true);
    const submitted = [
      { id: "adult", createdAt: 500, athleteId: "adult", contest: "air:OPEN:M", athlete: adult },
    ];
    const pool = submitted
      .filter((row) => isDutyPoolWave(row.athlete, today))
      .map((row) => ({ id: row.id, createdAt: row.createdAt, athleteId: row.athleteId, contest: row.contest }));
    expect(dutyForPool(pool)).toEqual({ remaining: 1, waived: false });
  });

  it("a minor with active guardian consent still counts toward the duty pool", () => {
    expect(isDutyPoolWave(activeMinor, today)).toBe(true);
    const submitted = [
      { id: "active", createdAt: 500, athleteId: "minor", contest: "air:OPEN:M", athlete: activeMinor },
    ];
    const pool = submitted
      .filter((row) => isDutyPoolWave(row.athlete, today))
      .map((row) => ({ id: row.id, createdAt: row.createdAt, athleteId: row.athleteId, contest: row.contest }));
    expect(dutyForPool(pool)).toEqual({ remaining: 1, waived: false });
  });

  it("loadStickyHoldStates reads consent history so a re-grant cannot erase a prior revoke", () => {
    const source = readFileSync("lib/entry-hold.ts", "utf8");
    const start = source.indexOf("async function loadStickyHoldStates");
    const body = source.slice(start);
    expect(source).toContain("from \"@/lib/judgeable\"");
    expect(body).toContain("select: { createdAt: true, revokedAt: true }");
    expect(body).toContain("dutyPoolAvailability(entry.athlete, today)");
    expect(readFileSync("lib/judgeable.ts", "utf8")).toContain("export function minorWithoutActiveConsent");
  });

  it("a waived wave stays released after consent is re-granted, and a new duty counts the minor again", () => {
    const air = "air:OPEN:M";
    const tube = "tube:OPEN:M";
    // Production re-grant creates a new GuardianConsent row and leaves the
    // revoked row in place (app/actions/guardian.ts:169, :280).
    const afterRevokeWindows = [{ start: 400, end: 1_500 }];
    const afterRegrantWindows = [
      { start: 400, end: 1_500 },
      { start: 2_000, end: null },
    ];
    const minorAfterRevoke = {
      id: "minor-1",
      createdAt: 500,
      athleteId: "minor",
      contest: air,
      available: afterRevokeWindows,
    };
    const minorAfterRegrant = { ...minorAfterRevoke, available: afterRegrantWindows };

    const afterRevoke = resolveStickyHolds({
      ownWaves: [{ id: "mine", createdAt: 1_000, contest: tube }],
      ownContests: [{ contest: tube, createdAt: 1_000 }],
      pool: [minorAfterRevoke],
      seals: [],
      judgeAthleteId: "judge",
    });
    expect(afterRevoke.get("mine")).toEqual({ held: false, remaining: 0, waived: true });
    expect(summarizeDuty(afterRevoke.values())).toEqual({ remaining: 0, waived: true });

    const afterRegrant = resolveStickyHolds({
      ownWaves: [{ id: "mine", createdAt: 1_000, contest: tube }],
      ownContests: [{ contest: tube, createdAt: 1_000 }],
      pool: [minorAfterRegrant],
      seals: [],
      judgeAthleteId: "judge",
    });
    // Already waived: stays released. The minor is in the pool again, so the
    // empty-pool sentence is not used (same as a later judgeable wave).
    expect(afterRegrant.get("mine")).toEqual({ held: false, remaining: 0, waived: false });
    expect(summarizeDuty(afterRegrant.values())).toEqual({ remaining: 0, waived: false });

    const newDuty = resolveStickyHolds({
      ownWaves: [
        { id: "mine", createdAt: 1_000, contest: tube },
        { id: "later", createdAt: 2_500, contest: "barrel:OPEN:M" },
      ],
      ownContests: [
        { contest: tube, createdAt: 1_000 },
        { contest: "barrel:OPEN:M", createdAt: 2_500 },
      ],
      pool: [minorAfterRegrant],
      seals: [],
      judgeAthleteId: "judge",
    });
    expect(newDuty.get("mine")).toEqual({ held: false, remaining: 0, waived: false });
    expect(newDuty.get("later")).toEqual({ held: true, remaining: 1, waived: false });
    expect(summarizeDuty(newDuty.values())).toEqual({ remaining: 1, waived: false });
  });

  it("dutyPoolAvailability records every consent window, including revoked ones", () => {
    const minor = {
      birthDate: new Date("2012-06-01T00:00:00.000Z"),
      user: {
        guardianConsents: [
          { createdAt: new Date(400), revokedAt: new Date(1_500) },
          { createdAt: new Date(2_000), revokedAt: null },
        ],
      },
    };
    expect(dutyPoolAvailability(minor, today)).toEqual([
      { start: 400, end: 1_500 },
      { start: 2_000, end: null },
    ]);
    expect(dutyPoolAvailability(adult, today)).toBeUndefined();
  });
});
