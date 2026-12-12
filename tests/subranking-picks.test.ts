import { describe, expect, it } from "vitest";
import {
  cleanPicks,
  foldSubRankingName,
  mergePicks,
  parseStoredPicks,
  subRankingMatches,
  suggestSubRankings,
} from "@/lib/subranking-picks";

const ALL = ["bahia", "florianopolis", "ipanema", "saopaulo", "saquarema"];

describe("sub-ranking search matcher", () => {
  it("ignores accents", () => {
    expect(foldSubRankingName("São Paulo")).toBe("sao paulo");
    expect(subRankingMatches("saopaulo", "São")).toBe(true);
    expect(subRankingMatches("florianópolis", "florianopolis")).toBe(true);
  });

  it("ignores case and a leading #", () => {
    expect(subRankingMatches("ipanema", "IPA")).toBe(true);
    expect(subRankingMatches("ipanema", "#Ipanema")).toBe(true);
  });

  it("reports no match", () => {
    expect(subRankingMatches("bahia", "xqzw")).toBe(false);
    expect(suggestSubRankings(ALL, "xqzw", [])).toEqual([]);
  });

  it("suggests only existing, not-yet-picked sub-rankings, prefix first", () => {
    expect(suggestSubRankings(ALL, "sa", [])).toEqual(["saopaulo", "saquarema"]);
    expect(suggestSubRankings(ALL, "sa", ["saopaulo"])).toEqual(["saquarema"]);
    expect(suggestSubRankings(ALL, "", ["bahia"])).toEqual(["florianopolis", "ipanema", "saopaulo", "saquarema"]);
  });
});

describe("picked sub-rankings list", () => {
  it("keeps order, drops unknown and duplicate tags", () => {
    expect(cleanPicks(ALL, ["rio-fake", "Ipanema", "#ipanema", "bahia", 3, null])).toEqual(["ipanema", "bahia"]);
    expect(cleanPicks(ALL, "nope")).toEqual([]);
  });

  it("merges visitor picks into the account, account first, new ones on the right", () => {
    expect(mergePicks(ALL, ["bahia", "ipanema"], ["ipanema", "saquarema"])).toEqual(["bahia", "ipanema", "saquarema"]);
  });

  it("reads localStorage safely", () => {
    expect(parseStoredPicks(null)).toEqual([]);
    expect(parseStoredPicks("{bad")).toEqual([]);
    expect(parseStoredPicks('["a", 1, "b"]')).toEqual(["a", "b"]);
  });
});

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { vi } from "vitest";
import { popularSubRankings, showPopularSubRankings } from "@/lib/subranking-picks";

vi.mock("@/app/actions/subranking-picks", () => ({
  saveSubRankingPicks: async () => ({ ok: true, picks: [] }),
  mergeVisitorSubRankingPicks: async () => ({ ok: true, picks: [] }),
  createSubRanking: async () => ({ ok: false, error: "failed" }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined }) }));
vi.mock("@/components/LocaleSwitch", () => ({
  LocaleHref: ({ href, children }: { href: string; children: unknown }) => createElement("a", { href }, children as never),
}));

describe("lote 09/12 item 1: popular sub-rankings", () => {
  it("orders by participants, then name, and drops empty tags", () => {
    expect(
      popularSubRankings([
        { tag: "bahia", participants: 2 },
        { tag: "ipanema", participants: 5 },
        { tag: "empty", participants: 0 },
        { tag: "araca", participants: 2 },
      ]),
    ).toEqual([
      { tag: "ipanema", participants: 5 },
      { tag: "araca", participants: 2 },
      { tag: "bahia", participants: 2 },
    ]);
  });

  it("shows only when the user takes part in none and picked none", () => {
    expect(showPopularSubRankings([], [])).toBe(true);
    expect(showPopularSubRankings(["ipanema"], [])).toBe(false);
    expect(showPopularSubRankings([], ["bahia"])).toBe(false);
  });

  it("renders the popular chips with participant counts", async () => {
    const { SubrankingsBuilder } = await import("@/components/SubrankingsBuilder");
    const html = renderToStaticMarkup(
      createElement(SubrankingsBuilder, {
        locale: "en",
        allTags: ["bahia", "ipanema"],
        columns: {},
        signedIn: true,
        accountPicks: [],
        ownTags: [],
        popular: [
          { tag: "ipanema", participants: 5 },
          { tag: "bahia", participants: 1 },
        ],
      }),
    );
    expect(html).toContain('data-testid="subranking-search"');
    expect(html).toContain('data-testid="subranking-popular"');
    expect(html).toContain("5 participants");
    expect(html).toContain("1 participant<");
    const own = renderToStaticMarkup(
      createElement(SubrankingsBuilder, {
        locale: "en",
        allTags: ["bahia", "ipanema"],
        columns: {},
        signedIn: true,
        accountPicks: [],
        ownTags: ["ipanema"],
        popular: [{ tag: "ipanema", participants: 5 }],
      }),
    );
    expect(own).not.toContain('data-testid="subranking-popular"');
  });

  it("keeps the existing page content and puts the explanation last", () => {
    const page = readFileSync("app/hashboards/page.tsx", "utf8");
    const at = (needle: string) => {
      const index = page.indexOf(needle);
      expect(index, needle).toBeGreaterThan(-1);
      return index;
    };
    const builder = at("<SubrankingsBuilder");
    const yours = at("copy.yoursHeading");
    const world = at('testId="subranking-column-world"');
    const all = at("copy.allHeading");
    const explainer = at('data-testid="subranking-explainer"');
    expect(page).toContain("highlight");
    expect(builder).toBeLessThan(yours);
    expect(yours).toBeLessThan(world);
    expect(world).toBeLessThan(all);
    expect(all).toBeLessThan(explainer);
    expect(explainer).toBeLessThan(at("copy.kicker"));
    expect(explainer).toBeLessThan(at("copy.lead"));
  });
});
