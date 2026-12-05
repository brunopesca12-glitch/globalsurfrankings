import { describe, expect, it } from "vitest";
import { headerOpenBallotWhere } from "@/lib/header-judge-count";
import { directJudgePath, landingPath } from "@/lib/login-destination";
import { judgingWeek } from "@/lib/iso-week";

describe("login lands straight on the ballot", () => {
  it("sends bare /judge to /judge/ballot, including a suspended or closed account", () => {
    expect(directJudgePath("/judge")).toBe("/judge/ballot");
    expect(directJudgePath("/judge?x=1")).toBe("/judge/ballot");
  });

  it("keeps every other requested path", () => {
    expect(directJudgePath("/enter")).toBe("/enter");
    expect(directJudgePath("/judge/welcome")).toBe("/judge/welcome");
    expect(directJudgePath("/judge/ballot")).toBe("/judge/ballot");
    expect(directJudgePath("/profile/edit")).toBe("/profile/edit");
  });

  it("keeps the /pt locale", () => {
    expect(landingPath("/judge/ballot", "pt")).toBe("/pt/judge/ballot");
    expect(landingPath("/judge/ballot", "en")).toBe("/judge/ballot");
    expect(landingPath("/enter", "pt")).toBe("/pt/enter");
    expect(landingPath("/guardian", "pt")).toBe("/pt/guardian");
  });
});

describe("header counter filter", () => {
  it("counts only this user's open ballots on waves still waiting in the open judging week", () => {
    const now = new Date("2026-12-04T15:00:00.000Z");
    const week = judgingWeek(now);
    expect(headerOpenBallotWhere("u1", now)).toMatchObject({
      userId: "u1",
      status: "OPEN",
      entry: {
        status: "SUBMITTED",
        isoYear: week.isoYear,
        isoWeek: week.isoWeek,
        NOT: { athlete: { user: { guardianConsents: { none: { revokedAt: null } } } } },
      },
    });
  });
});
