import { describe, expect, it } from "vitest";
import { athleteCardSubrankings, subrankingCardLine, subrankingRankLabel } from "@/lib/athlete-card-subrankings";
import type { RankingRow } from "@/lib/data";
import { isReservedSubrankingTag, RESERVED_SUBRANKING_MESSAGE } from "@/lib/reserved-subranking-tags";
import { planSubRankingCreate } from "@/lib/subranking-create";
import { compareSeasonRows, sameSeasonRank, sharedSeasonPlaces } from "@/lib/season-rank";
import { sortRanking } from "@/lib/ranking-columns";
import { titleRankingSlug, canonicalRankingRedirect, resolveRankingSlug } from "@/lib/ranking-slug";
import { firstRankingInstant } from "@/lib/portal-week";
import { seasonWeekNumber } from "@/lib/nomenclature";
import { judgingClose, submissionClose, submissionWeek } from "@/lib/iso-week";
import { mondayCount, SEASON_ONE } from "@/lib/seasons";

function rankingRow(partial: Partial<RankingRow> & Pick<RankingRow, "athleteId" | "displayName" | "slug" | "points">): RankingRow {
  return {
    verification: "VERIFIED",
    verifiedAt: null,
    city: null,
    hashtags: [],
    results: 1,
    publicProfile: true,
    country: "US",
    weeklyWins: 0,
    bestResultant: 1,
    activeWeeks: 1,
    clipEntryId: null,
    ...partial,
  };
}

describe("athlete card subranking thresholds", () => {
  it("hides a subranking with fewer than 10 athletes", () => {
    const world = Array.from({ length: 9 }, (_, index) =>
      rankingRow({
        athleteId: `a${index}`,
        displayName: `A${index}`,
        slug: `a${index}`,
        points: 90 - index,
        hashtags: ["northshore"],
      }),
    );
    expect(athleteCardSubrankings({ athleteId: "a0", tags: ["northshore"], world })).toEqual([]);
    expect(subrankingCardLine({ rank: 1, title: "northshore", field: 9 })).toBeNull();
  });

  it("shows #1 NAME for 10 to 50 athletes", () => {
    const world = Array.from({ length: 10 }, (_, index) =>
      rankingRow({
        athleteId: `a${index}`,
        displayName: `A${index}`,
        slug: `a${index}`,
        points: 90 - index,
        hashtags: ["northshore"],
      }),
    );
    const rows = athleteCardSubrankings({ athleteId: "a0", tags: ["northshore"], world });
    expect(rows).toEqual([{ rank: 1, title: "northshore", slug: "northshore", field: 10 }]);
    expect(subrankingRankLabel(1, 10)).toBe("#1");
    expect(subrankingCardLine(rows[0]!)).toBe("#1 northshore");
    expect(subrankingCardLine({ rank: 1, title: "northshore", field: 50 })).toBe("#1 northshore");
  });

  it("shows #1 of N NAME when the field is larger than 50", () => {
    expect(subrankingRankLabel(1, 64)).toBe("#1 of 64");
    expect(subrankingCardLine({ rank: 1, title: "northshore", field: 64 })).toBe("#1 of 64 northshore");
  });
});

describe("reserved subranking tags", () => {
  it("rejects country, division, modality, and brand names", () => {
    for (const tag of ["brazil", "usa", "australia", "portugal", "france", "indonesia", "japan", "hawaii", "BR", "men", "women", "open", "junior", "u18", "masters", "pool", "poolride", "tube", "aerial", "frontside", "backside", "paddlein", "smallwave", "thecrown", "ripcurl", "quiksilver", "billabong", "roxy", "hurley", "oakley", "vans", "volcom", "oneill", "patagonia", "wsl", "redbull", "monster", "nike", "adidas"]) {
      expect(isReservedSubrankingTag(tag), tag).toBe(true);
      expect(planSubRankingCreate([], tag)).toEqual({ kind: "invalid", reason: "reserved" });
    }
    expect(isReservedSubrankingTag("northshore")).toBe(false);
    expect(planSubRankingCreate([], "northshore")).toEqual({ kind: "new", tag: "northshore", similar: [] });
    expect(RESERVED_SUBRANKING_MESSAGE).toMatch(/reserved/i);
  });
});

describe("season ranking tiebreaker", () => {
  const row = (id: string, points: number, weeklyWins: number, bestResultant: number) =>
    rankingRow({ athleteId: id, displayName: id, slug: id, points, weeklyWins, bestResultant });

  it("breaks a points tie by more weekly wins", () => {
    const ordered = sortRanking([row("ada", 100, 1, 4), row("bea", 100, 2, 8)]);
    expect(ordered.map((item) => item.athleteId)).toEqual(["bea", "ada"]);
    expect(compareSeasonRows(ordered[0]!, ordered[1]!)).toBeLessThan(0);
  });

  it("breaks a weekly-wins tie by best single-week placement", () => {
    const ordered = sortRanking([row("ada", 100, 1, 3), row("bea", 100, 1, 1)]);
    expect(ordered.map((item) => item.athleteId)).toEqual(["bea", "ada"]);
  });

  it("shares the rank number when wins and best placement also tie", () => {
    const ordered = sortRanking([row("zed", 100, 1, 2), row("amy", 100, 1, 2), row("cio", 90, 4, 1)]);
    expect(sameSeasonRank(ordered[0]!, ordered[1]!)).toBe(true);
    expect(sharedSeasonPlaces(ordered)).toEqual([1, 1, 3]);
  });
});

describe("canonical ranking URLs and season calendar", () => {
  it("uses short canonical ranking slugs and redirects the old ones", () => {
    expect(titleRankingSlug("best-tube")).toBe("tube");
    expect(titleRankingSlug("wave-pool")).toBe("pool");
    expect(canonicalRankingRedirect("best-tube")).toBe("tube");
    expect(canonicalRankingRedirect("title-pool-ride")).toBe("pool");
    expect(resolveRankingSlug("tube")).toEqual({ kind: "title", slug: "tube", modality: "best-tube" });
    expect(resolveRankingSlug("best-tube")).toEqual({ kind: "title", slug: "tube", modality: "best-tube" });
  });

  it("aligns Season One week 1 and week 43 with the published calendar", () => {
    expect(submissionWeek(new Date("2027-01-01T12:00:00.000Z"))).toEqual({ isoYear: 2027, isoWeek: 1 });
    expect(submissionWeek(new Date("2027-01-08T23:59:59.999Z"))).toEqual({ isoYear: 2027, isoWeek: 1 });
    expect(submissionClose(2027, 1).toISOString()).toBe("2027-01-08T23:59:59.999Z");
    expect(judgingClose(2027, 1).toISOString()).toBe("2027-01-10T23:59:59.999Z");
    expect(judgingClose(2027, 43).toISOString()).toBe("2027-10-31T23:59:59.999Z");
    expect(firstRankingInstant().toISOString()).toBe("2027-01-11T12:00:00.000Z");
    expect(seasonWeekNumber(2027, 1, SEASON_ONE.startsOn)).toBe(1);
    expect(seasonWeekNumber(2027, 43, SEASON_ONE.startsOn)).toBe(43);
    expect(mondayCount(SEASON_ONE.startsOn, SEASON_ONE.endsOn)).toBe(43);
  });
});
