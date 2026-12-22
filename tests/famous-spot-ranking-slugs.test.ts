import { describe, expect, it } from "vitest";
import { resolveRankingSlug } from "@/lib/ranking-slug";
import { isPublicSubrankingTag, isReservedSubrankingTag } from "@/lib/reserved-subranking-tags";
import { planSubRankingCreate } from "@/lib/subranking-create";
import { FAMOUS_SPOT_TAGS } from "@/lib/subranking-kinds";

const FAMOUS_LEAGUE_SPOTS = ["pipeline", "jbay", "arpoador", "mavericks", "teahupoo", "nazare"] as const;
const RESERVED_NON_SPOTS = ["brazil", "usa", "australia", "portugal", "france", "japan", "hawaii", "ripcurl", "men"] as const;

describe("famous league Spot ranking slugs", () => {
  it("lists the six league-reserved Spots", () => {
    expect([...FAMOUS_SPOT_TAGS]).toEqual(["pipeline", "mavericks", "jbay", "teahupoo", "nazare", "arpoador"]);
  });

  it("resolves all six famous league Spots at /rankings/sub-<spot>", () => {
    for (const tag of FAMOUS_LEAGUE_SPOTS) {
      expect(isPublicSubrankingTag(tag), tag).toBe(true);
      expect(resolveRankingSlug(`sub-${tag}`), `/rankings/sub-${tag}`).toEqual({
        kind: "sub",
        slug: `sub-${tag}`,
        tag,
      });
      expect(resolveRankingSlug(`sub-${tag}`, [...FAMOUS_LEAGUE_SPOTS, "northshore"]), `/rankings/sub-${tag}`).toEqual({
        kind: "sub",
        slug: `sub-${tag}`,
        tag,
      });
    }
  });

  it("still rejects reserved country names and other non-spot reserved tags", () => {
    for (const tag of RESERVED_NON_SPOTS) {
      expect(isReservedSubrankingTag(tag), tag).toBe(true);
      expect(isPublicSubrankingTag(tag), tag).toBe(false);
      expect(resolveRankingSlug(`sub-${tag}`, [tag, "northshore", ...FAMOUS_LEAGUE_SPOTS]), tag).toBeNull();
      expect(resolveRankingSlug(tag, [tag]), tag).toBeNull();
    }
    expect(resolveRankingSlug("sub-northshore", ["brazil", "northshore"])).toEqual({
      kind: "sub",
      slug: "sub-northshore",
      tag: "northshore",
    });
  });

  it("still blocks users from creating the six famous league Spot tags", () => {
    for (const tag of FAMOUS_LEAGUE_SPOTS) {
      expect(isReservedSubrankingTag(tag), tag).toBe(true);
      expect(planSubRankingCreate([], tag)).toEqual({ kind: "invalid", reason: "reserved" });
      expect(planSubRankingCreate(["northshore"], `#${tag}`)).toEqual({ kind: "invalid", reason: "reserved" });
    }
    expect(planSubRankingCreate([], "northshore")).toEqual({ kind: "new", tag: "northshore", similar: [] });
  });
});
