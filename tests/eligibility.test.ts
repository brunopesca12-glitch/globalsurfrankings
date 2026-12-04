import { describe, expect, it } from "vitest";
import { eligibilityFor } from "@/lib/eligibility";
import { demoPair } from "@/lib/demo-clips";
import { circuitClock, daysUntilMonday, judgingStreak, mondayCountdown, purseMirror } from "@/lib/season-clock";
import { resolveCollege } from "@/lib/tribunal";

const open = {
  role: "ATHLETE" as const,
  hasAthlete: true,
  seatedLegends: false,
  seatedProfessionals: false,
  chamber: false,
  ranked: false,
  override: null,
};

describe("eligibility", () => {
  it("gives everyone Public, and a competitor Ranked, and the top slice Chamber", () => {
    expect(eligibilityFor(open).college).toBe("PUBLIC");
    expect(eligibilityFor({ ...open, ranked: true }).college).toBe("RANKED");
    expect(eligibilityFor({ ...open, ranked: true, chamber: true }).college).toBe("CHAMBER");
  });

  it("lets an invitation outrank a ranking, and a desk override outrank the invitation", () => {
    expect(eligibilityFor({ ...open, seatedLegends: true, chamber: true, ranked: true }).college).toBe("LEGENDS");
    expect(eligibilityFor({ ...open, seatedProfessionals: true, override: "PUBLIC" }).college).toBe("PUBLIC");
    expect(eligibilityFor({ ...open, override: "LEGENDS" }).why).toContain("desk");
  });

  it("explains why the desk does not judge and a profile-less account still sits in Public", () => {
    expect(eligibilityFor({ ...open, role: "ADMIN", hasAthlete: false }).college).toBeNull();
    expect(eligibilityFor({ ...open, hasAthlete: false }).college).toBe("PUBLIC");
    expect(
      resolveCollege({
        role: "ATHLETE",
        seatedLegends: false,
        seatedProfessionals: false,
        chamber: false,
        ranked: false,
        hasAthlete: false,
      }),
    ).toBe("PUBLIC");
  });
});

describe("season clock", () => {
  it("calls the weeks before opening day a preseason demo", () => {
    const clock = circuitClock(new Date("2026-10-19T12:00:00.000Z"));
    expect(clock.phase).toBe("preseason");
    expect(clock.headline).toContain("Jan 1, 2027");
    expect(clock.headline).toContain("Season One");
    expect(clock.detail).toContain("closed test");
    expect(clock.detail.toLowerCase()).not.toMatch(/preseason|pré-temporada|pre-season/);
  });

  it("counts down to Monday and keeps a streak that is still open this week", () => {
    expect(daysUntilMonday(new Date("2026-10-19T12:00:00.000Z"))).toBe(0);
    expect(daysUntilMonday(new Date("2026-10-20T12:00:00.000Z"))).toBe(6);
    expect(judgingStreak([{ isoYear: 2026, isoWeek: 42 }], new Date("2026-10-19T12:00:00.000Z"))).toBe(1);
    expect(purseMirror({ college: "PROFESSIONALS", today: "2026-10-19", startsOn: "2027-03-01" }).tone).toBe("none");
    expect(purseMirror({ college: "PROFESSIONALS", today: "2027-04-01", startsOn: "2027-03-01" }).tone).toBe("pending");
    expect(purseMirror({ college: "PUBLIC", today: "2027-04-01", startsOn: "2027-03-01" }).tone).toBe("unpaid");
    expect(mondayCountdown(new Date("2026-10-19T12:00:00.000Z"))).toContain("publishes today");
    expect(mondayCountdown(new Date("2026-10-19T12:00:00.000Z"))).toContain("12:00");
    expect(mondayCountdown(new Date("2026-10-19T15:00:00.000Z"))).toContain("published today");
    expect(mondayCountdown(new Date("2026-10-19T15:00:00.000Z"))).toContain("12:00");
    expect(mondayCountdown(new Date("2026-10-18T15:00:00.000Z"))).toContain("tomorrow");
  });
});

describe("demo clips", () => {
  it("gives the two sides of a ballot different files", () => {
    const pair = demoPair("ballot-1");
    expect(pair.drawn).not.toBe(pair.board);
    expect(pair.drawn.startsWith("/demo-waves/")).toBe(true);
  });
});
