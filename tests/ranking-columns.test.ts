import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { RankingRow } from "@/lib/data";
import { filterByHashtag, sequenceColumns, topTen, worldRanking } from "@/lib/ranking-columns";
import { RankingColumn } from "@/components/RankingColumn";

vi.mock("next/navigation", () => ({ usePathname: () => "/ranking" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { ...props, href }, children),
}));

function row(name: string, points: number, hashtags: string[] = []): RankingRow {
  return {
    athleteId: name,
    displayName: name,
    slug: name.toLowerCase(),
    verification: "VERIFIED",
    verifiedAt: null,
    city: null,
    hashtags,
    points,
    results: 1,
    publicProfile: true,
    clipEntryId: `clip-${name}`,
  };
}

function editions(entries: Record<string, RankingRow[]>) {
  return new Map(Object.entries(entries).map(([key, rows]) => [key, new Map(rows.map((r) => [r.athleteId, r]))]));
}

describe("Season World Ranking (09/12 10:02)", () => {
  it("adds every modality of the division per athlete and drops clips", () => {
    const world = worldRanking(
      editions({
        "best-tube:OPEN:M": [row("Ana", 10), row("Bia", 30)],
        "pool-ride:OPEN:M": [row("Ana", 25)],
        "pool-ride:OPEN:W": [row("Cris", 99)],
      }),
      "OPEN",
      "M",
    );
    expect(world.map((r) => [r.displayName, r.points, r.results])).toEqual([
      ["Ana", 35, 2],
      ["Bia", 30, 1],
    ]);
    expect(world.every((r) => r.clipEntryId === null)).toBe(true);
  });
});

describe("top ten with the signed-in athlete (22:49 / 22:50)", () => {
  const rows = Array.from({ length: 40 }, (_, i) => row(`S${String(i + 1).padStart(2, "0")}`, 400 - i));
  it("shows ten rows and the viewer's real place below when outside the top ten", () => {
    const { top, mine } = topTen(rows, "S37");
    expect(top).toHaveLength(10);
    expect(top.some((r) => r.me)).toBe(false);
    expect(mine).toMatchObject({ place: 37, name: "S37", me: true });
  });
  it("marks the viewer inside the top ten and adds no extra line", () => {
    const { top, mine } = topTen(rows, "S03");
    expect(top[2]!.me).toBe(true);
    expect(mine).toBeNull();
  });
  it("changes nothing for a visitor", () => {
    const { top, mine } = topTen(rows, null);
    expect(top.every((r) => !r.me)).toBe(true);
    expect(mine).toBeNull();
  });
});

describe("hashtag field and single sub-ranking columns", () => {
  it("filters by a normalized hashtag", () => {
    const rows = [row("Ana", 3, ["Itacaré"]), row("Bia", 2, ["leme"]), row("Cris", 1, ["itacare"])];
    expect(filterByHashtag(rows, "#ITACARE").map((r) => r.displayName)).toEqual(["Ana", "Cris"]);
    expect(filterByHashtag(rows, "")).toHaveLength(3);
  });
  it("pours one ranking into three columns in sequence", () => {
    const cols = sequenceColumns(Array.from({ length: 25 }, (_, i) => i + 1));
    expect(cols.map((c) => [c[0], c.at(-1)])).toEqual([[1, 9], [10, 18], [19, 25]]);
    expect(sequenceColumns([1, 2])).toEqual([[1], [2]]);
  });
});

describe("RankingColumn", () => {
  it("bolds and highlights the viewer, highlights the global column, links to the full ranking", () => {
    const rows = Array.from({ length: 12 }, (_, i) => row(`S${i + 1}`, 100 - i));
    const { top, mine } = topTen(rows, "S12");
    const html = renderToStaticMarkup(
      createElement(RankingColumn, { title: "Season World Ranking", rows: top, mine, highlight: true, seeHref: "/ranking?theme=world", seeLabel: "See full ranking", emptyLabel: "-" }),
    );
    expect(html).toContain('data-highlight="global"');
    expect(html).toContain("ranking-column-me");
    expect(html).toMatch(/<strong class="font-bold">.*S12/);
    expect(html).toContain("bg-[#c8ff3d]");
    expect(html).toContain("See full ranking");
    expect(html).not.toContain("<video");
  });
});
