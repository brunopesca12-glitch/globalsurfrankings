import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { headerOpenBallotWhere } from "@/lib/header-judge-count";
import { copy } from "@/lib/i18n";
import {
  ENTER_NO_WAVES_NOTICE,
  ENTER_NO_WAVES_PATH,
  directJudgePath,
  landingPath,
  postAuthPath,
} from "@/lib/login-destination";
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
    expect(landingPath("/judge/welcome", "pt")).toBe("/pt/judge/welcome");
    expect(landingPath("/judge/welcome", "en")).toBe("/judge/welcome");
    expect(landingPath("/enter", "pt")).toBe("/pt/enter");
    expect(landingPath(ENTER_NO_WAVES_PATH, "pt")).toBe(`/pt/enter?notice=${ENTER_NO_WAVES_NOTICE}`);
    expect(landingPath("/guardian", "pt")).toBe("/pt/guardian");
  });
});

describe("after login or sign-up, land on judging when a wave is waiting", () => {
  const base = { accountStatus: "ACTIVE", requested: "/judge" };

  it("sends a judge with an open wave to welcome, or to the ballot once onboarded", () => {
    expect(postAuthPath({ ...base, openBallots: 8, onboarded: false })).toBe("/judge/welcome");
    expect(postAuthPath({ ...base, openBallots: 1, onboarded: true })).toBe("/judge/ballot");
    expect(postAuthPath({ ...base, requested: "/enter", openBallots: 3, onboarded: false })).toBe("/judge/welcome");
    expect(postAuthPath({ ...base, requested: "/judge/ballot", openBallots: 3, onboarded: true })).toBe(
      "/judge/ballot",
    );
  });

  it("sends /enter with the no-waves notice when nothing is waiting", () => {
    expect(postAuthPath({ ...base, openBallots: 0, onboarded: false })).toBe(ENTER_NO_WAVES_PATH);
    expect(postAuthPath({ ...base, requested: "/enter", openBallots: 0, onboarded: true })).toBe(
      ENTER_NO_WAVES_PATH,
    );
    expect(landingPath(ENTER_NO_WAVES_PATH, "en")).toBe(ENTER_NO_WAVES_PATH);
    expect(landingPath(ENTER_NO_WAVES_PATH, "pt")).toBe(`/pt/enter?notice=${ENTER_NO_WAVES_NOTICE}`);
  });

  it("keeps a guardian on /guardian and leaves a deep link alone", () => {
    expect(
      postAuthPath({ accountStatus: "PENDING_GUARDIAN", requested: "/judge", openBallots: 8, onboarded: true }),
    ).toBe("/guardian");
    expect(postAuthPath({ ...base, requested: "/ranking", openBallots: 8, onboarded: true })).toBe("/ranking");
    expect(postAuthPath({ ...base, requested: "/profile", openBallots: 0, onboarded: true })).toBe("/profile");
  });

  it("shows the EN and PT notice on /enter and keeps the existing quiet-desk copy", () => {
    // DIARIO_DE_DECISOES.md:96 asks for a clear notice but does not fix the wording.
    // These strings are Kai's 16:17 order.
    expect(copy("en").enterNoWavesNotice).toBe("No waves to judge right now. You can send yours.");
    expect(copy("pt").enterNoWavesNotice).toBe("Nenhuma onda para julgar agora. Você pode enviar a sua.");
    expect(copy("en").noWavesNow).toBe("No waves to judge right now.");
    expect(copy("pt").noWavesNow).toBe("Sem ondas para julgar agora.");
    const enter = readFileSync("app/enter/page.tsx", "utf8");
    expect(enter).toContain("enterNoWavesNotice");
    expect(enter).toContain("ENTER_NO_WAVES_NOTICE");
    expect(enter).toContain('role="status"');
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
