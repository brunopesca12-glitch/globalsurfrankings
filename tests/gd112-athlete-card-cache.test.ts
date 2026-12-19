import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { ATHLETE_CARD_CACHE_VERSION, athleteCardCacheKey } from "@/lib/athlete-card";

const previousSha = process.env.VERCEL_GIT_COMMIT_SHA;

afterEach(() => {
  if (previousSha === undefined) delete process.env.VERCEL_GIT_COMMIT_SHA;
  else process.env.VERCEL_GIT_COMMIT_SHA = previousSha;
});

describe("GD-112 athlete-card cache key", () => {
  it("versions the unstable_cache key by deploy commit and keeps the athlete-card tag", () => {
    process.env.VERCEL_GIT_COMMIT_SHA = "cc15f972aad7186c73e046e34cc156ce494396f5";
    expect(ATHLETE_CARD_CACHE_VERSION).toBe("v2");
    expect(athleteCardCacheKey("thiago-lemos", "en")).toEqual([
      "athlete-card",
      "thiago-lemos",
      "en",
      "v2",
      "cc15f972aad7186c73e046e34cc156ce494396f5",
    ]);
    expect(athleteCardCacheKey("mateo-cruz", "pt")).toContain("v2");
    expect(athleteCardCacheKey("mateo-cruz", "pt")).toContain(process.env.VERCEL_GIT_COMMIT_SHA);

    delete process.env.VERCEL_GIT_COMMIT_SHA;
    expect(athleteCardCacheKey("thiago-lemos", "en")).toEqual([
      "athlete-card",
      "thiago-lemos",
      "en",
      "v2",
      "local",
    ]);

    const png = readFileSync("app/athlete/[slug]/card.png/route.tsx", "utf8");
    expect(png).toContain("athleteCardCacheKey(slug, locale)");
    expect(png).toContain('tags: ["athlete-card", `athlete-card-${slug}`]');
    expect(readFileSync("app/api/cron/monday-verdict/route.ts", "utf8")).toContain('revalidateTag("athlete-card")');
  });
});
