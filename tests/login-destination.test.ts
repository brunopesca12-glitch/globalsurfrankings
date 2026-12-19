import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { headerOpenBallotWhere } from "@/lib/header-judge-count";
import { copy } from "@/lib/i18n";
import {
  ENTER_NO_WAVES_NOTICE,
  ENTER_NO_WAVES_PATH,
  directJudgePath,
  isGenericAuthPath,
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

  it("sends a first visit on /judge to practice and a returning judge to /judge", () => {
    expect(postAuthPath({ ...base, hasEligibleWave: true, firstVisit: true })).toBe("/practice");
    expect(postAuthPath({ ...base, hasEligibleWave: true, firstVisit: false })).toBe("/judge");
    expect(postAuthPath({ ...base, requested: "/pt/judge", hasEligibleWave: true, firstVisit: false })).toBe("/judge");
    expect(postAuthPath({ ...base, requested: "/judge?intent=submit", hasEligibleWave: false, firstVisit: true })).toBe(
      "/practice?intent=submit",
    );
    expect(landingPath("/judge", "pt")).toBe("/pt/judge");
    expect(landingPath("/practice?intent=submit", "pt")).toBe("/pt/practice?intent=submit");
  });

  it("lands a plain sign-in with no callback on Home, and never sends ADMIN to practice", () => {
    expect(postAuthPath({ ...base, requested: "", hasEligibleWave: true, firstVisit: true })).toBe("/");
    expect(postAuthPath({ ...base, requested: "/", hasEligibleWave: true, firstVisit: true })).toBe("/");
    expect(postAuthPath({ ...base, requested: "/judge", hasEligibleWave: true, firstVisit: true, role: "ADMIN" })).toBe(
      "/judge",
    );
    expect(postAuthPath({ ...base, requested: "/judge", hasEligibleWave: true, firstVisit: true, role: "ATHLETE" })).toBe(
      "/practice",
    );
  });

  it("keeps the no-waves notice path for an explicit enter link", () => {
    expect(landingPath(ENTER_NO_WAVES_PATH, "en")).toBe(ENTER_NO_WAVES_PATH);
    expect(landingPath(ENTER_NO_WAVES_PATH, "pt")).toBe(`/pt/enter?notice=${ENTER_NO_WAVES_NOTICE}`);
  });

  it("respects an explicit /enter and /pt/enter callback the same way, even when a wave is waiting", () => {
    expect(postAuthPath({ ...base, requested: "/enter", hasEligibleWave: true })).toBe("/enter");
    expect(postAuthPath({ ...base, requested: "/pt/enter", hasEligibleWave: true })).toBe(
      "/pt/enter",
    );
    expect(postAuthPath({ ...base, requested: "/enter", hasEligibleWave: false })).toBe("/enter");
    expect(landingPath("/enter", "en")).toBe("/enter");
    expect(landingPath("/enter", "pt")).toBe("/pt/enter");
    expect(landingPath("/pt/enter", "en")).toBe("/pt/enter");
    expect(landingPath("/pt/enter", "pt")).toBe("/pt/enter");
  });

  it("treats only the generic /judge screen as a landing path, in both locales", () => {
    expect(isGenericAuthPath("/judge")).toBe(true);
    expect(isGenericAuthPath("/pt/judge")).toBe(true);
    expect(isGenericAuthPath("/judge?x=1")).toBe(true);
    expect(isGenericAuthPath("")).toBe(false);
    expect(isGenericAuthPath("/")).toBe(false);
    expect(isGenericAuthPath("/enter")).toBe(false);
    expect(isGenericAuthPath("/pt/enter")).toBe(false);
    expect(isGenericAuthPath("/judge/welcome")).toBe(false);
    expect(isGenericAuthPath("/judge/ballot")).toBe(false);
    expect(isGenericAuthPath("/ranking")).toBe(false);
  });

  it("keeps a guardian on /guardian and leaves a deep link or explicit callback alone", () => {
    expect(
      postAuthPath({
        accountStatus: "PENDING_GUARDIAN",
        requested: "/judge",
        hasEligibleWave: true,
      }),
    ).toBe("/guardian");
    expect(postAuthPath({ ...base, requested: "/ranking", hasEligibleWave: true })).toBe(
      "/ranking",
    );
    expect(postAuthPath({ ...base, requested: "/profile", hasEligibleWave: false })).toBe(
      "/profile",
    );
    expect(
      postAuthPath({ ...base, requested: "/enter?recheck=1", hasEligibleWave: true }),
    ).toBe("/enter?recheck=1");
    expect(postAuthPath({ ...base, requested: "/judge/welcome", hasEligibleWave: true })).toBe(
      "/judge/welcome",
    );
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
        OR: [
          { isoYear: week.isoYear, isoWeek: week.isoWeek },
          {
            holdReason: { in: ["QUORUM", "DUTY", "REVIEW"] },
            OR: [{ isoYear: { lt: week.isoYear } }, { isoYear: week.isoYear, isoWeek: { lt: week.isoWeek } }],
          },
        ],
        NOT: { athlete: { user: { guardianConsents: { none: { revokedAt: null } } } } },
      },
    });
  });
});
