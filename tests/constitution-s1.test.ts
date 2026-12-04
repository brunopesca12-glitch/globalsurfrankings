import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COLLEGE_FORWARD, COLLEGE_ROLLBACK } from "@/lib/college-migration";
import {
  judgingClose,
  judgingHasClosed,
  judgingWeek,
  submissionWeek,
  weekKey,
} from "@/lib/iso-week";
import { compareRankedWaves } from "@/lib/median";
import { chamberAthleteIds, chamberCutoff, resolveCollege } from "@/lib/tribunal";
import { bigWaveDecision, BIG_WAVE_SLUG } from "@/lib/big-wave";

describe("competition week in UTC−03", () => {
  const friday = new Date("2026-03-07T02:59:59.999Z");
  const saturday = new Date("2026-03-07T03:00:00.000Z");
  const sunday = new Date("2026-03-09T02:59:59.999Z");
  const monday = new Date("2026-03-09T03:00:00.000Z");

  it("keeps Friday 23:59:59.999 and moves Saturday 00:00:00 into the next week", () => {
    const closed = submissionWeek(friday);
    const next = submissionWeek(saturday);
    expect(weekKey(closed.isoYear, closed.isoWeek)).toBe("2026-W10");
    expect(weekKey(next.isoYear, next.isoWeek)).toBe("2026-W11");
  });

  it("keeps judging open through Sunday 23:59:59.999 and closes at Monday 00:00:00", () => {
    const open = judgingWeek(sunday);
    const shut = judgingWeek(monday);
    expect(weekKey(open.isoYear, open.isoWeek)).toBe("2026-W10");
    expect(weekKey(shut.isoYear, shut.isoWeek)).toBe("2026-W11");
    expect(judgingHasClosed(2026, 10, sunday)).toBe(false);
    expect(judgingHasClosed(2026, 10, monday)).toBe(true);
    expect(judgingClose(2026, 10).toISOString()).toBe("2026-03-09T02:59:59.999Z");
  });
});

describe("tie cascade", () => {
  const wave = (id: string, createdAt: number, places: Record<string, number | null>) => ({
    id,
    createdAt,
    seats: Object.entries(places).map(([college, place]) => ({
      college: college as "PUBLIC" | "RANKED" | "CHAMBER" | "PROFESSIONALS" | "LEGENDS",
      place,
    })),
  });

  it("drops Public, then Ranked, then Chamber, then Professionals, then uses submission time", () => {
    const tiedOnAll = wave("public-noise", 9, { PUBLIC: 9, RANKED: 1, CHAMBER: 2 });
    const publicHelpsTheWorse = wave("public-better", 1, { PUBLIC: 1, RANKED: 3, CHAMBER: 2 });
    expect(compareRankedWaves(tiedOnAll, publicHelpsTheWorse)).toBeLessThan(0);

    const legendsOnlyA = wave("early", 1, { LEGENDS: 3 });
    const legendsOnlyB = wave("late", 5, { LEGENDS: 3 });
    expect(compareRankedWaves(legendsOnlyA, legendsOnlyB)).toBeLessThan(0);
    expect(compareRankedWaves(legendsOnlyA, legendsOnlyB)).not.toBe(0);
  });
});

describe("chamber size", () => {
  it("rounds up and keeps a minimum of one", () => {
    expect(chamberCutoff(1)).toBe(1);
    expect(chamberCutoff(5)).toBe(1);
    expect(chamberCutoff(10)).toBe(2);
    expect(chamberAthleteIds([[{ athleteId: "past", points: 1 }, { athleteId: "now", points: 9 }]])).toEqual(["now"]);
  });
});

describe("minors and big wave", () => {
  it("blocks a minor from Biggest Paddle-In Wave and seats one in a paid college", () => {
    expect(bigWaveDecision({ birthIso: "2012-01-01", onIso: "2027-06-01", modality: BIG_WAVE_SLUG }).ok).toBe(false);
    expect(bigWaveDecision({ birthIso: "2012-01-01", onIso: "2027-06-01", modality: "best-tube" }).ok).toBe(true);
    expect(bigWaveDecision({ birthIso: "2000-01-01", onIso: "2027-06-01", modality: BIG_WAVE_SLUG }).ok).toBe(true);
    expect(resolveCollege({ role: "ATHLETE", seatedLegends: true, seatedProfessionals: false, chamber: false, ranked: false, minor: true })).toBe("LEGENDS");
    expect(resolveCollege({ role: "ATHLETE", seatedLegends: false, seatedProfessionals: true, chamber: false, ranked: true, minor: true })).toBe("PROFESSIONALS");
  });
});

describe("college migration map", () => {
  it("is a bijection and the SQL files carry both directions", () => {
    for (const [oldValue, next] of Object.entries(COLLEGE_FORWARD)) {
      expect(COLLEGE_ROLLBACK[next]).toBe(oldValue);
    }
    const forward = readFileSync("prisma/migrations/20261204140000_college_s1/migration.sql", "utf8");
    const back = readFileSync("prisma/rollback/20261204140000_college_s1.sql", "utf8");
    for (const [oldValue, next] of Object.entries(COLLEGE_FORWARD)) {
      expect(forward).toContain(`WHEN '${oldValue}' THEN '${next}'`);
    }
    for (const [next, oldValue] of Object.entries(COLLEGE_ROLLBACK)) {
      expect(back).toContain(`WHEN '${next}' THEN '${oldValue}'`);
    }
    expect(forward).toContain('DROP TYPE "College"');
    expect(back).toContain('DROP TYPE "College"');
  });
});
