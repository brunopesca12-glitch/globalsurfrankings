import { describe, expect, it } from "vitest";
import { THEMES, modalityWeight } from "@/lib/catalogue";
import { worldRanking } from "@/lib/ranking-columns";
import { isReservedSubrankingTag, isPublicSubrankingTag } from "@/lib/reserved-subranking-tags";
import { resolveRankingSlug, canonicalRankingRedirect } from "@/lib/ranking-slug";
import { FAMOUS_SPOTS } from "@/lib/subranking-kinds";
import { spotTagFromPlace } from "@/lib/spot-tag";
import type { RankingRow } from "@/lib/data";
import { readFileSync } from "node:fs";

function row(id: string, points: number): RankingRow {
  return {
    athleteId: id,
    displayName: id,
    slug: id,
    verification: "VERIFIED",
    verifiedAt: null,
    city: null,
    country: "BR",
    hashtags: [],
    points,
    results: 1,
    publicProfile: true,
    clipEntryId: null,
  };
}

describe("seventeen modalities, Spot and Crew package", () => {
  it("lists 13 Ocean and 4 Pool modalities with the approved weights", () => {
    expect(THEMES).toHaveLength(17);
    expect(THEMES.filter((theme) => theme.group === "ocean")).toHaveLength(13);
    expect(THEMES.filter((theme) => theme.group === "pool")).toHaveLength(4);
    expect(modalityWeight("tube")).toBe(1);
    expect(modalityWeight("big-wave-paddle-in")).toBe(1.25);
    expect(modalityWeight("pool-aerial")).toBe(0.75);
    expect(THEMES.filter((theme) => theme.adultOnly).map((theme) => theme.slug)).toEqual([
      "step-off-tube",
      "big-wave-paddle-in",
      "big-wave-tow-in",
    ]);
  });

  it("weights Global Surfer of the Year: Tube ×1 + Big Wave Paddle-In ×1.25 + Pool Aerial ×0.75", () => {
    const editions = new Map<string, Map<string, RankingRow>>([
      ["tube:OPEN:M", new Map([["a", row("a", 1000)]])],
      ["big-wave-paddle-in:OPEN:M", new Map([["a", row("a", 1000)]])],
      ["pool-aerial:OPEN:M", new Map([["a", row("a", 1000)]])],
    ]);
    const ranked = worldRanking(editions, "OPEN", "M");
    expect(ranked[0]?.points).toBe(3000);
  });

  it("turns a typed place into a Spot tag and refuses reserved country names", () => {
    expect(spotTagFromPlace("Pipeline")).toBe("pipeline");
    expect(spotTagFromPlace("Beyond The Club")).toBe("beyondtheclub");
    expect(spotTagFromPlace("Brazil")).toBeNull();
  });

  it("reserves country names and the six league Spots, while keeping famous Spots public", () => {
    expect(isReservedSubrankingTag("brazil")).toBe(true);
    expect(isReservedSubrankingTag("pipeline")).toBe(true);
    expect(isPublicSubrankingTag("pipeline")).toBe(true);
    expect(isPublicSubrankingTag("brazil")).toBe(false);
    expect(FAMOUS_SPOTS.map((spot) => spot.tag)).toEqual(["pipeline", "mavericks", "jbay", "teahupoo", "nazare", "arpoador"]);
  });

  it("redirects old ranking URLs and resolves the new ones", () => {
    expect(canonicalRankingRedirect("the-crown")).toBe("global");
    expect(canonicalRankingRedirect("best-tube")).toBe("tube");
    expect(canonicalRankingRedirect("wave-pool")).toBe("pool-tube");
    expect(resolveRankingSlug("global")).toEqual({ kind: "global", slug: "global" });
    expect(resolveRankingSlug("tube")).toEqual({ kind: "title", slug: "tube", modality: "tube" });
  });

  it("records the 22 December 2026 amendment on the Constitution", () => {
    const constitution = readFileSync("content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md", "utf8");
    expect(constitution).toContain("Public amendment log");
    expect(constitution).toContain("22 December 2026");
    expect(constitution).toContain("Seventeen modalities");
    expect(constitution).toContain("Global Surfer of the Year");
    expect(constitution).toContain("Every surf fan.");
    expect(constitution).toContain("Nobody judges in two colleges at the same time.");
    expect(constitution).toContain("Art. 14 amended: the Public college is every surf fan.");
    expect(constitution).not.toMatch(/The Crown/);
    expect(constitution).not.toContain("Everyone on the platform.");
  });
});
