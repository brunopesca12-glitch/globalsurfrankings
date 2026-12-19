import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { DesktopLeaderboard } from "@/components/desktop/DesktopLeaderboard";
import { FullRankingBoard } from "@/components/desktop/FullRankingBoard";
import type { RankingRow } from "@/lib/data";
import {
  crownRankingRows,
  filterEditionsByCountry,
  filterRankingSearch,
  FULL_RANKING_PAGE_SIZE,
  HOME_CROWN_SLICE,
  shownCountForPlace,
  titleRankingRows,
  visibleRankingCount,
} from "@/lib/full-ranking";
import { keepPtPath } from "@/lib/locale-path";
import { annualTitle } from "@/lib/nomenclature";
import {
  CROWN_RANKING_SLUG,
  rankingPagePath,
  resolveRankingSlug,
} from "@/lib/ranking-slug";
import { isPublicHandle, isReservedHandle, RESERVED_HANDLES } from "@/lib/reserved-handles";

vi.mock("@/app/actions/subranking-picks", () => ({
  createSubRanking: async () => ({ ok: false, error: "signIn" }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { href, ...props }, children),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ refresh: () => undefined }),
}));

function athlete(partial: Partial<RankingRow> & Pick<RankingRow, "athleteId" | "displayName" | "points">): RankingRow {
  return {
    slug: partial.slug ?? partial.athleteId,
    verification: "NONE",
    verifiedAt: null,
    city: null,
    country: partial.country ?? "BR",
    hashtags: partial.hashtags ?? [],
    results: 1,
    publicProfile: true,
    clipEntryId: null,
    ...partial,
  } as RankingRow;
}

function manyCrown(count: number, countryFor?: (index: number) => string) {
  const tube = new Map<string, RankingRow>();
  for (let index = 0; index < count; index += 1) {
    const id = `s${String(index + 1).padStart(2, "0")}`;
    tube.set(
      id,
      athlete({
        athleteId: id,
        displayName: `Surfer ${index + 1}`,
        slug: `surfer-${index + 1}`,
        points: count - index,
        country: countryFor?.(index) ?? (index % 2 === 0 ? "BR" : "PT"),
        hashtags: index < 3 ? ["saopaulo"] : [],
      }),
    );
  }
  return new Map([["best-tube:OPEN:M", tube]]);
}

function home(locale: "en" | "pt", editions = manyCrown(12), country?: string, division?: string) {
  return renderToStaticMarkup(
    createElement(DesktopLeaderboard, {
      locale,
      editions,
      weekPoints: [],
      tags: [{ tag: "saopaulo", participants: 3 }],
      country,
      division,
      signedIn: false,
      presenter: null,
      now: new Date("2027-01-02T18:00:00.000Z"),
    }),
  );
}

function board(locale: "en" | "pt", rows: ReturnType<typeof crownRankingRows>, viewer: string | null = null, family: "crown" | "title" | "sub" = "crown") {
  return renderToStaticMarkup(
    createElement(FullRankingBoard, {
      locale,
      slug: family === "crown" ? CROWN_RANKING_SLUG : family === "title" ? "frontside" : "sub-saopaulo",
      title: family === "crown" ? "Global Surfer of the Year" : family === "title" ? annualTitle("frontside") : "#saopaulo",
      family,
      rows,
      division: "OPEN_M",
      country: "",
      countries: ["BR", "PT"],
      viewerAthleteId: viewer,
    }),
  );
}

describe("GD-110 slim home", () => {
  it("shows a Top 10 Crown slice and the real full-ranking count", () => {
    const editions = manyCrown(12);
    const en = home("en", editions);
    const pt = home("pt", editions);
    expect(HOME_CROWN_SLICE).toBe(10);
    expect(en).toContain("Surfer 1");
    expect(en).toContain("Surfer 10");
    expect(en).not.toContain("Surfer 11");
    expect(en).not.toContain("Surfer 12");
    expect(en).toContain("View full ranking (12)");
    expect(en).toContain('data-testid="crown-full-ranking"');
    expect(en).toContain('href="/rankings/the-crown"');
    expect(pt).toContain("Ver ranking completo (12)");
    expect(pt).toContain('href="/pt/rankings/the-crown"');
  });

  it("keeps the filtered Crown count and Country/Division on the full-ranking link", () => {
    const editions = manyCrown(12, (index) => (index < 4 ? "PT" : "BR"));
    const html = home("en", editions, "PT", "OPEN_M");
    expect(html).toContain("View full ranking (4)");
    expect(html).toContain('href="/rankings/the-crown?country=PT"');
    const divided = home("en", editions, "PT", "OPEN_W");
    expect(divided).toContain('href="/rankings/the-crown?division=OPEN_W&amp;country=PT"');
  });

  it("makes each Every Title header and footer a ranking link, and keeps surfer names on the athlete page", () => {
    const editions = new Map([
      [
        "frontside:OPEN:M",
        new Map([["ada", athlete({ athleteId: "ada", displayName: "Ada Lane", slug: "ada-lane", points: 9 })]]),
      ],
      [
        "best-tube:OPEN:M",
        new Map([["ada", athlete({ athleteId: "ada", displayName: "Ada Lane", slug: "ada-lane", points: 12 })]]),
      ],
    ]);
    const en = home("en", editions);
    const pt = home("pt", editions);
    expect(en).toContain("Frontside Surfer of the Year");
    expect(en).toContain('data-testid="title-card-link-frontside"');
    expect(en).toContain('href="/rankings/frontside"');
    expect(en).toContain('data-testid="title-card-full-best-tube"');
    expect(en).toContain("View full ranking");
    expect(en).toContain('href="/athlete/ada-lane"');
    expect(pt).toContain('href="/pt/rankings/frontside"');
    expect(pt).toContain("Ver ranking completo");
    expect(pt).toContain('href="/pt/athlete/ada-lane"');
  });
});

describe("GD-110 ranking slugs", () => {
  it("resolves The Crown, Every Title, sub-rankings, and unknown slugs", () => {
    expect(resolveRankingSlug("the-crown")).toEqual({ kind: "crown", slug: "the-crown" });
    expect(resolveRankingSlug("crown")).toEqual({ kind: "crown", slug: "the-crown" });
    expect(resolveRankingSlug("frontside")).toEqual({ kind: "title", slug: "frontside", modality: "frontside" });
    expect(resolveRankingSlug("best-tube")).toEqual({ kind: "title", slug: "best-tube", modality: "best-tube" });
    expect(resolveRankingSlug("tube")).toEqual({ kind: "title", slug: "best-tube", modality: "best-tube" });
    expect(resolveRankingSlug("saopaulo", ["saopaulo"])).toEqual({ kind: "sub", slug: "saopaulo", tag: "saopaulo" });
    expect(resolveRankingSlug("sub-saopaulo", ["saopaulo"])).toEqual({ kind: "sub", slug: "sub-saopaulo", tag: "saopaulo" });
    expect(resolveRankingSlug("sub-frontside", ["frontside"])).toEqual({ kind: "sub", slug: "sub-frontside", tag: "frontside" });
    expect(resolveRankingSlug("frontside", ["frontside"])).toEqual({ kind: "title", slug: "frontside", modality: "frontside" });
    expect(resolveRankingSlug("missing-board", ["saopaulo"])).toBeNull();
    expect(resolveRankingSlug("sub-unknown", ["saopaulo"])).toBeNull();
  });

  it("keeps rankings reserved so /[handle] cannot swallow /rankings/[slug]", () => {
    expect(RESERVED_HANDLES.has("rankings")).toBe(true);
    expect(isReservedHandle("rankings")).toBe(true);
    expect(isPublicHandle("rankings")).toBe(false);
    expect(readFileSync("app/[handle]/route.ts", "utf8")).toContain("isPublicHandle");
    expect(readFileSync("app/rankings/[slug]/page.tsx", "utf8")).toContain("notFound()");
    expect(readFileSync("app/pt/rankings/[slug]/page.tsx", "utf8")).toContain("app/rankings/[slug]/page");
    expect(keepPtPath("/rankings/the-crown", "pt")).toBe("/pt/rankings/the-crown");
    expect(rankingPagePath("the-crown", "en", { division: "OPEN_W", country: "BR" })).toBe(
      "/rankings/the-crown?division=OPEN_W&country=BR",
    );
  });
});

describe("GD-110 full ranking board", () => {
  it("filters by country and searches by name or @handle", () => {
    const editions = manyCrown(6);
    const scoped = filterEditionsByCountry(editions, "PT");
    const rows = crownRankingRows(scoped, "OPEN", "M");
    expect(rows.every((row) => row.country === "PT")).toBe(true);
    expect(rows.length).toBe(3);
    const named = filterRankingSearch(crownRankingRows(editions, "OPEN", "M"), "Surfer 2");
    expect(named.map((row) => row.slug)).toEqual(["surfer-2"]);
    const handle = filterRankingSearch(crownRankingRows(editions, "OPEN", "M"), "@SURFER-3");
    expect(handle.map((row) => row.slug)).toEqual(["surfer-3"]);
  });

  it("pages in blocks of 50 and expands far enough for My position", () => {
    expect(FULL_RANKING_PAGE_SIZE).toBe(50);
    expect(visibleRankingCount(80, 50)).toBe(50);
    expect(visibleRankingCount(80, 100)).toBe(80);
    expect(shownCountForPlace(12)).toBe(50);
    expect(shownCountForPlace(51)).toBe(100);
    expect(shownCountForPlace(120)).toBe(150);
  });

  it("renders filters, search, pagination, and My position in English and Portuguese", () => {
    const rows = crownRankingRows(manyCrown(55), "OPEN", "M");
    const en = board("en", rows, "s51");
    const pt = board("pt", rows, "s51");
    expect(en).toContain('data-testid="full-ranking-search"');
    expect(en).toContain("Search athlete or @handle");
    expect(en).toContain('data-testid="full-ranking-countries"');
    expect(en).toContain('data-testid="full-ranking-divisions"');
    expect(en).toContain("World");
    expect(en).toContain("Brazil");
    expect(en).toContain("My position");
    expect(en).toContain("Show 50 more");
    expect(en).toContain("Surfer 1");
    expect(en).toContain("Surfer 50");
    expect(en).not.toContain("Surfer 51");
    expect(en).toContain('href="/athlete/surfer-1"');
    expect(pt).toContain("Buscar atleta ou @handle");
    expect(pt).toContain("Minha posição");
    expect(pt).toContain("Mostrar mais 50");
    expect(pt).toContain("Mundo");
    expect(pt).toContain('href="/pt/athlete/surfer-1"');
    const titleRows = titleRankingRows(
      new Map([["frontside:OPEN:M", new Map([["ada", athlete({ athleteId: "ada", displayName: "Ada Lane", slug: "ada-lane", points: 4 })]])]]),
      "frontside",
      "OPEN",
      "M",
    );
    const titleHtml = board("en", titleRows as ReturnType<typeof crownRankingRows>, null, "title");
    expect(titleHtml).toContain("Frontside Surfer of the Year");
    expect(titleHtml).toContain("Ada Lane");
    expect(titleHtml).not.toContain("Show 50 more");
  });
});
