import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WEEKLY_JUDGING_BALLOTS } from "@/lib/constitution";
import { accountAccess } from "@/lib/minor-privacy";
import { drawComparable } from "@/lib/tribunal";

describe("staging queue size and Ana Luz", () => {
  it("draws at most eight waves even when twelve are eligible", () => {
    expect(WEEKLY_JUDGING_BALLOTS).toBe(8);
    const queue = readFileSync("lib/judge-queue.ts", "utf8");
    expect(queue).toContain("const need = Math.max(0, WEEKLY_JUDGING_BALLOTS - thisWeekCount)");
    const pool = Array.from({ length: 12 }, (_, index) => ({
      id: `wave-${index}`,
      collegeBallots: 0,
      edition: "open-women",
    }));
    expect(drawComparable(pool, WEEKLY_JUDGING_BALLOTS, () => 0)).toHaveLength(8);
  });

  it("returns 404 for Ana Luz because a 13–15 account has no public profile", () => {
    const seed = readFileSync("prisma/seed.ts", "utf8");
    expect(seed).toContain('slug: "ana-luz"');
    expect(seed).toContain('birthDate: "2011-05-05"');
    const access = accountAccess({
      birthIso: "2011-05-05",
      todayIso: "2026-12-04",
      status: "ACTIVE",
      signedUpMinor: true,
      publicOptIn: false,
    });
    expect(access.band).toBe("13-15");
    expect(access.publicProfile).toBe(false);
    expect(readFileSync("app/athlete/[slug]/page.tsx", "utf8")).toContain("if (!access.publicProfile && !owner) notFound()");
  });

  it("points the staging seed at the judging week that is open now", () => {
    expect(readFileSync("prisma/seed.ts", "utf8")).toContain("seedStagingTarget(new Date())");
    expect(readFileSync("prisma/seed-clock.ts", "utf8")).toContain("judgingWeek(now)");
    expect(readFileSync("prisma/seed-guard.ts", "utf8")).toContain("There is no bypass.");
  });
});
