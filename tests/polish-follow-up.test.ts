import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { athleteCardSubrankings } from "@/lib/athlete-card-subrankings";
import type { RankingRow } from "@/lib/data";
import { SITEMAP_PATHS, staticSitemapPaths } from "@/lib/public-site";
import { resolveRankingSlug, TITLE_CANONICAL } from "@/lib/ranking-slug";
import { isPublicSubrankingTag, isReservedSubrankingTag } from "@/lib/reserved-subranking-tags";
import { popularSubRankings } from "@/lib/subranking-picks";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { href, ...props }, children),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
  usePathname: () => "/",
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("@/lib/db", () => ({
  prisma: {
    athlete: { findMany: async () => [] },
    entry: { findMany: async () => [] },
  },
}));
vi.mock("@/lib/data", () => ({
  listHashtagCounts: async () => [
    { tag: "brazil", participants: 4 },
    { tag: "northshore", participants: 2 },
  ],
  listHashtags: async () => ["brazil", "northshore"],
  getSeasonRankings: async () => new Map(),
  getAthleteByUser: async () => null,
  getHashtagBoard: async () => ({ placedAthletes: 0, rows: [] }),
}));
vi.mock("@/lib/auth", () => ({ auth: async () => null }));
vi.mock("@/lib/locale", () => ({ getLocale: async () => "en" }));
vi.mock("@/lib/subranking-removal-store", () => ({ loadRemovalPanel: async () => null }));
vi.mock("@/app/actions/subranking-picks", () => ({
  createSubRanking: async () => ({ ok: false, error: "signIn" }),
  joinCrew: async () => ({ ok: false, error: "signIn" }),
}));

import sitemap from "@/app/sitemap";
import RankingSlugPage from "@/app/rankings/[slug]/page";
import HashboardPage from "@/app/hashboards/[tag]/page";
import { DesktopLeaderboard } from "@/components/desktop/DesktopLeaderboard";

const PUBLIC_ROOTS = ["app", "components", "content", "lib"];
const PUBLIC_EXT = /\.(ts|tsx|md|json)$/;
const OLD_RANKING_SLUGS = [
  "tube",
  "aerial",
  "big-wave-paddle-in",
  "small-beach-break",
  "pool-tube",
  "title-tube",
  "title-pool-ride",
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (PUBLIC_EXT.test(name)) out.push(path);
  }
  return out;
}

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

describe("sitemap lists English canonical URLs only", () => {
  it("keeps every /pt path out of the static sitemap and of sitemap()", async () => {
    expect(SITEMAP_PATHS.some((path) => String(path) === "/pt" || String(path).startsWith("/pt/"))).toBe(false);
    expect(staticSitemapPaths(["/board/tube"]).some((path) => path === "/pt" || path.startsWith("/pt/"))).toBe(false);
    const entries = await sitemap();
    const urls = entries.map((entry) => entry.url);
    expect(urls.length).toBeGreaterThan(0);
    expect(urls.filter((url) => /https:\/\/gsr\.surf\/pt(?:\/|$)/.test(url))).toEqual([]);
    const rankingUrls = urls.filter((url) => url.includes("/rankings/"));
    for (const url of rankingUrls) {
      const slug = url.split("/rankings/")[1]?.replace(/\/$/, "") ?? "";
      expect(OLD_RANKING_SLUGS, url).not.toContain(slug);
      if (slug && slug !== "global" && !slug.startsWith("sub-")) {
        expect(Object.values(TITLE_CANONICAL).includes(slug) || ["frontside-lines", "backside-lines"].includes(slug), url).toBe(true);
      }
    }
  });
});

describe("neutral international wording", () => {
  it("keeps CBSurf and R$ out of public pages and the Constitution", () => {
    const files = PUBLIC_ROOTS.flatMap((root) => walk(root));
    expect(files.length).toBeGreaterThan(10);
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/CBSurf/);
      expect(text, file).not.toMatch(/R\$/);
    }
    const constitution = readFileSync("content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md", "utf8");
    expect(constitution).toContain("national surfing federations");
    expect(constitution).toContain("payout floor of USD 50");
    expect(readFileSync("app/rules/page.tsx", "utf8")).toContain("OfficialConstitution");
  });
});

describe("reserved subranking tags stay hidden and 404", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("treats brazil as reserved and drops it from public lists", () => {
    expect(isReservedSubrankingTag("brazil")).toBe(true);
    expect(isPublicSubrankingTag("brazil")).toBe(false);
    expect(isPublicSubrankingTag("northshore")).toBe(true);
    expect(
      popularSubRankings([
        { tag: "brazil", participants: 9 },
        { tag: "northshore", participants: 2 },
      ]),
    ).toEqual([{ tag: "northshore", participants: 2 }]);
    expect(resolveRankingSlug("sub-brazil", ["brazil", "northshore"])).toBeNull();
    expect(resolveRankingSlug("brazil", ["brazil"])).toBeNull();
    expect(resolveRankingSlug("sub-northshore", ["brazil", "northshore"])).toEqual({
      kind: "sub",
      slug: "sub-northshore",
      tag: "northshore",
    });
  });

  it("returns 404 for /rankings/sub-brazil and /hashboards/brazil", async () => {
    await expect(
      RankingSlugPage({
        params: Promise.resolve({ slug: "sub-brazil" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow("NOT_FOUND");
    await expect(
      HashboardPage({
        params: Promise.resolve({ tag: "brazil" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow("NOT_FOUND");
  });

  it("hides reserved tags on the Home subranking pills and the athlete card", () => {
    const html = renderToStaticMarkup(
      createElement(DesktopLeaderboard, {
        locale: "en",
        editions: new Map(),
        weekPoints: [],
        tags: [
          { tag: "brazil", participants: 8 },
          { tag: "northshore", participants: 3 },
        ],
        signedIn: false,
        presenter: null,
      }),
    );
    expect(html).toContain("SUB-RANKINGS");
    expect(html).not.toContain("#brazil");
    expect(html).not.toContain("/hashboards/brazil");

    const world = Array.from({ length: 10 }, (_, index) =>
      rankingRow({
        athleteId: `a${index}`,
        displayName: `A${index}`,
        slug: `a${index}`,
        points: 90 - index,
        hashtags: ["brazil", "northshore"],
      }),
    );
    expect(athleteCardSubrankings({ athleteId: "a0", tags: ["brazil", "northshore"], world })).toEqual([
      { rank: 1, title: "northshore", slug: "northshore", field: 10 },
    ]);
  });
});
