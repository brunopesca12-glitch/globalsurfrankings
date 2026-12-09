import { describe, expect, it, vi } from "vitest";
import { creditBalance, creditLine, creditSubmitNotice, creditsEarned } from "@/lib/judging-credits";
import { holdStateForWave, judgingCreditsForUser, judgmentsStillRequired, resolveStickyHolds } from "@/lib/entry-hold";
import { judgingWeek } from "@/lib/iso-week";

const tube = "tube:OPEN:M";
const air = "air:OPEN:M";

/** n judgeable waves of other athletes in a contest the surfer did not enter, sealed one by one. */
function poolOf(n: number) {
  return Array.from({ length: n }, (_, i) => ({ id: `p${i}`, createdAt: 1 + i, athleteId: `other${i}`, contest: air }));
}
function sealsOf(n: number) {
  return Array.from({ length: n }, (_, i) => ({ entryId: `p${i}`, sealedAt: 10_000 + i }));
}

describe("annual judging bank: credits from sealed ballots", () => {
  it("earns 0, 0, 1 and 2 credits from 0, 2, 3 and 7 sealed ballots", () => {
    expect([0, 2, 3, 7].map(creditsEarned)).toEqual([0, 0, 1, 2]);
    expect(creditBalance({ sealed: 0, sent: 0 }).available).toBe(0);
    expect(creditBalance({ sealed: 2, sent: 0 }).available).toBe(0);
    expect(creditBalance({ sealed: 3, sent: 0 }).available).toBe(1);
    expect(creditBalance({ sealed: 7, sent: 0 }).available).toBe(2);
  });

  it("spending a credit: every wave sent uses one, the balance never goes below zero", () => {
    expect(creditBalance({ sealed: 7, sent: 1 })).toMatchObject({ earned: 2, spent: 1, available: 1, owed: 0 });
    expect(creditBalance({ sealed: 7, sent: 2 })).toMatchObject({ available: 0, owed: 0, needForNewWave: 2 });
    // 3 waves sent on 7 ballots: 2 credits cover 2 waves, the third still owes 2 ballots.
    expect(creditBalance({ sealed: 7, sent: 3 })).toMatchObject({ available: 0, owed: 2, needForNewWave: 5 });
    expect(creditBalance({ sealed: 3, sent: 1 })).toMatchObject({ available: 0, owed: 0, toNext: 3, needForNewWave: 3 });
    expect(creditBalance({ sealed: Number.NaN, sent: -4 })).toMatchObject({ sealed: 0, spent: 0, available: 0 });
  });

  it("writes the balance for the owner view and the submission screen in both languages", () => {
    expect(creditLine(creditBalance({ sealed: 7, sent: 0 }), "en")).toContain("2 submission credits");
    expect(creditLine(creditBalance({ sealed: 3, sent: 0 }), "en")).toContain("1 submission credit.");
    expect(creditLine(creditBalance({ sealed: 7, sent: 0 }), "pt")).toContain("2 créditos de envio");
    expect(creditLine(creditBalance({ sealed: 2, sent: 0 }), "pt")).toContain("faltam 1 julgamento para o próximo");
    expect(creditSubmitNotice(creditBalance({ sealed: 3, sent: 0 }), "en")).toContain("You have 1 submission credit");
    expect(creditSubmitNotice(creditBalance({ sealed: 2, sent: 0 }), "en")).toContain("no submission credit");
    expect(creditSubmitNotice(creditBalance({ sealed: 3, sent: 0 }), "pt")).toContain("Você tem 1 crédito de envio");
  });
});

describe("annual judging bank: the hold follows the credits", () => {
  const hold = (waves: { id: string; createdAt: number; contest: string }[], sealed: number) =>
    resolveStickyHolds({
      ownWaves: waves,
      ownContests: waves.map((w) => ({ contest: w.contest, createdAt: w.createdAt })),
      pool: poolOf(12),
      seals: sealsOf(sealed),
      judgeAthleteId: "me",
    });
  const one = [{ id: "w1", createdAt: 50, contest: tube }];

  it("one wave: held with 0 and 2 ballots, released with 3 and 7", () => {
    expect(hold(one, 0).get("w1")).toEqual({ held: true, remaining: 3, waived: false });
    expect(hold(one, 2).get("w1")).toEqual({ held: true, remaining: 1, waived: false });
    expect(hold(one, 3).get("w1")).toEqual({ held: false, remaining: 0, waived: false });
    expect(hold(one, 7).get("w1")).toEqual({ held: false, remaining: 0, waived: false });
  });

  it("the ballots need not fall in the same week as the wave", () => {
    const weeks = [Date.UTC(2026, 2, 3, 15), Date.UTC(2026, 5, 9, 15), Date.UTC(2026, 8, 15, 15)];
    expect(new Set(weeks.map((time) => judgingWeek(new Date(time)).isoWeek)).size).toBe(3);
    const released = resolveStickyHolds({
      ownWaves: one,
      ownContests: [{ contest: tube, createdAt: 50 }],
      pool: poolOf(5),
      seals: weeks.map((sealedAt, i) => ({ entryId: `p${i}`, sealedAt })),
      judgeAthleteId: "me",
    });
    expect(released.get("w1")?.held).toBe(false);
  });

  it("spending: two waves need 6 ballots; 7 ballots cover both, a third wave is held", () => {
    const waves = [
      { id: "w1", createdAt: 50, contest: tube },
      { id: "w2", createdAt: 60, contest: "barrel:OPEN:M" },
    ];
    const three = hold(waves, 3);
    expect(three.get("w1")?.held).toBe(false);
    expect(three.get("w2")).toEqual({ held: true, remaining: 3, waived: false });
    const seven = hold(waves, 7);
    expect(seven.get("w1")?.held).toBe(false);
    expect(seven.get("w2")?.held).toBe(false);
    const third = hold([...waves, { id: "w3", createdAt: 70, contest: "air:OPEN:F" }], 7);
    expect(third.get("w3")).toEqual({ held: true, remaining: 2, waived: false });
  });

  it("keeps the empty-pool release and the position math", () => {
    expect(judgmentsStillRequired(0, 0)).toBe(3);
    expect(judgmentsStillRequired(1, 4)).toBe(2);
    expect(holdStateForWave(1, 3, 0)).toEqual({ held: false, remaining: 0, waived: true });
    expect(holdStateForWave(0, 3, Number.POSITIVE_INFINITY).held).toBe(false);
  });
});

describe("annual judging bank: balance read from existing rows", () => {
  const now = new Date(Date.UTC(2026, 11, 9, 15));
  const year = judgingWeek(now).isoYear;

  function fakeDb(sealed: number, sent: number) {
    const own = Array.from({ length: sent }, (_, i) => ({
      id: `own${i}`,
      createdAt: new Date(Date.UTC(2026, 10, 1 + i)),
      isoYear: year,
      isoWeek: 40 + i,
      themeId: `t${i}`,
      category: "OPEN",
      sex: "M",
      athlete: { userId: "u1" },
    }));
    const ballots = Array.from({ length: sealed }, (_, i) => ({
      userId: "u1",
      entryId: `p${i}`,
      sealedAt: new Date(Date.UTC(2026, 0, 12 + i * 20, 15)),
      isoYear: year,
      isoWeek: 5 + i,
      entry: {
        athleteId: `other${i}`,
        themeId: "air",
        category: "OPEN",
        sex: "M",
        isoYear: year,
        isoWeek: 5 + i,
        athlete: { userId: `other-user${i}` },
      },
    }));
    return {
      season: { findUnique: vi.fn(async () => ({ id: "s1" })) },
      user: {
        findMany: vi.fn(async () => [
          {
            id: "u1",
            role: "ATHLETE",
            accountStatus: "ACTIVE",
            collegeOverride: null,
            signedUpMinor: false,
            birthDate: new Date("1990-01-01"),
            seats: [],
            athlete: { id: "a1", birthDate: new Date("1990-01-01") },
          },
        ]),
      },
      entry: {
        findMany: vi.fn(async (args: { where: { status?: unknown; athlete?: unknown } }) =>
          args.where.athlete && args.where.status ? own : [],
        ),
      },
      ballot: { findMany: vi.fn(async () => ballots) },
    };
  }

  it("0, 2, 3 and 7 sealed ballots give 0, 0, 1 and 2 free credits; sending waves spends them", async () => {
    for (const [sealed, available] of [[0, 0], [2, 0], [3, 1], [7, 2]] as const) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const balance = await judgingCreditsForUser(fakeDb(sealed, 0) as any, "u1", now);
      expect(balance).toMatchObject({ sealed, available, spent: 0 });
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const spent = await judgingCreditsForUser(fakeDb(7, 1) as any, "u1", now);
    expect(spent).toMatchObject({ sealed: 7, earned: 2, spent: 1, available: 1 });
  });
});
