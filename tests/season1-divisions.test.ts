import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/image", () => ({ default: () => null }));
vi.mock("@/components/LocaleSwitch", () => ({
  LocaleHref: ({ href, children }: { href: string; children: unknown }) => createElement("a", { href }, children as never),
}));

import { themesFor } from "@/lib/catalogue";
import {
  CATEGORY_CODES,
  chosenDivision,
  divisionAllowsAge,
  eligibleDivisions,
  inducedDivision,
} from "@/lib/category";
import { readBoardDivision } from "@/lib/board-link";
import { localeHref } from "@/lib/locale-path";
import { HEADER_LINKS } from "@/lib/public-site";
import { rankingDivisions, rankingModalities, readRankingDivision } from "@/lib/ranking-divisions";
import { RankingsSection } from "@/components/RankingsSection";

describe("items 9, 9b, 9c: Season 1 divisions", () => {
  it("lists Open, Masters 40+, 50+, 60+, sub-18 and sub-15", () => {
    expect([...CATEGORY_CODES]).toEqual(["OPEN", "MASTERS_40", "MASTERS_50", "MASTERS_60", "U18", "U15"]);
  });

  it("checks eligibility at the boundaries 12/13, 14/15, 17/18, 39/40, 49/50, 59/60", () => {
    // Account floor 13 (Art. 7 §1): no division under 13.
    expect(eligibleDivisions(12)).toEqual(["OPEN", "U18", "U15"]);
    expect(eligibleDivisions(13)).toEqual(["OPEN", "U18", "U15"]);
    expect(eligibleDivisions(14)).toEqual(["OPEN", "U18", "U15"]);
    expect(eligibleDivisions(15)).toEqual(["OPEN", "U18"]);
    expect(eligibleDivisions(17)).toEqual(["OPEN", "U18"]);
    expect(eligibleDivisions(18)).toEqual(["OPEN"]);
    expect(eligibleDivisions(39)).toEqual(["OPEN"]);
    // Minimum age, no ceiling: a 56-year-old may race 40+ or Open (DIARIO line 265).
    expect(eligibleDivisions(40)).toEqual(["OPEN", "MASTERS_40"]);
    expect(eligibleDivisions(49)).toEqual(["OPEN", "MASTERS_40"]);
    expect(eligibleDivisions(50)).toEqual(["OPEN", "MASTERS_40", "MASTERS_50"]);
    expect(eligibleDivisions(56)).toContain("MASTERS_40");
    expect(eligibleDivisions(59)).toEqual(["OPEN", "MASTERS_40", "MASTERS_50"]);
    expect(eligibleDivisions(60)).toEqual(["OPEN", "MASTERS_40", "MASTERS_50", "MASTERS_60"]);
    expect(divisionAllowsAge("OPEN", 14)).toBe(true);
    expect(divisionAllowsAge("JUNIOR", 14)).toBe(false);
  });

  it("pre-selects the easiest division (induction)", () => {
    expect(inducedDivision(13)).toBe("U15");
    expect(inducedDivision(14)).toBe("U15");
    expect(inducedDivision(15)).toBe("U18");
    expect(inducedDivision(16)).toBe("U18");
    expect(inducedDivision(17)).toBe("U18");
    expect(inducedDivision(18)).toBe("OPEN");
    expect(inducedDivision(39)).toBe("OPEN");
    expect(inducedDivision(40)).toBe("MASTERS_40");
    expect(inducedDivision(45)).toBe("MASTERS_40");
    expect(inducedDivision(50)).toBe("MASTERS_50");
    expect(inducedDivision(52)).toBe("MASTERS_50");
    expect(inducedDivision(59)).toBe("MASTERS_50");
    expect(inducedDivision(60)).toBe("MASTERS_60");
    expect(inducedDivision(63)).toBe("MASTERS_60");
  });

  it("keeps sub-18 and sub-15 out of the big wave modality (18+ only, Art. 7 §3)", () => {
    expect(themesFor("U18")).not.toContainEqual(expect.objectContaining({ slug: "big-wave-paddle-in" }));
    expect(themesFor("U15")).toHaveLength(14);
    expect(themesFor("MASTERS_60")).toHaveLength(17);
    expect(eligibleDivisions(16, "big-wave-paddle-in")).toEqual(["OPEN"]);
    expect(themesFor("U18")).toHaveLength(14);
    expect(inducedDivision(16, "big-wave-paddle-in")).toBe("OPEN");
    expect(chosenDivision("U18", 16, "big-wave-paddle-in")).toBeNull();
  });

  it("accepts a chosen eligible division, induces when none is chosen, refuses the rest", () => {
    expect(chosenDivision(null, 56, "pool-tube")).toBe("MASTERS_50");
    expect(chosenDivision("", 56, "pool-tube")).toBe("MASTERS_50");
    expect(chosenDivision("MASTERS_40", 56, "pool-tube")).toBe("MASTERS_40");
    expect(chosenDivision("OPEN", 56, "pool-tube")).toBe("OPEN");
    expect(chosenDivision("MASTERS_60", 56, "pool-tube")).toBeNull();
    expect(chosenDivision("OPEN", 14, "pool-tube")).toBe("OPEN");
    expect(chosenDivision("U15", 16, "pool-tube")).toBeNull();
    expect(chosenDivision("JUNIOR", 16, "pool-tube")).toBeNull();
  });

  it("reads the new divisions from board links", () => {
    expect(readBoardDivision("MASTERS_60", "W")).toEqual({ category: "MASTERS_60", sex: "W" });
    expect(readBoardDivision("U15", "M")).toEqual({ category: "U15", sex: "M" });
    expect(readBoardDivision("masters", "M")).toEqual({ category: "MASTERS_40", sex: "M" });
  });
});

describe("item 8: Home Rankings section", () => {
  it("lists the division filter, men and women, default Open men", () => {
    expect(rankingDivisions("en").map((item) => item.label)).toEqual([
      "Open men",
      "Open women",
      "Masters 40+ men",
      "Masters 40+ women",
      "Grandmasters 50+ men",
      "Grandmasters 50+ women",
      "Kahuna 60+ men",
      "Kahuna 60+ women",
      "Sub-18 men",
      "Sub-18 women",
      "Sub-15 men",
      "Sub-15 women",
    ]);
    expect(rankingDivisions("pt").map((item) => item.label)).toContain("sub-15 feminino");
    expect(readRankingDivision(undefined).id).toBe("OPEN_M");
    expect(readRankingDivision("nope").id).toBe("OPEN_M");
    expect(readRankingDivision("U15_W").id).toBe("U15_W");
  });

  it("uses the raw modality names on the modality columns", () => {
    expect(rankingModalities().map((item) => item.name)).toEqual([
      "Tube",
      "Tube of Consequence",
      "Step-Off Tube",
      "Frontside Lines",
      "Big Frontside Lines",
      "Backside Lines",
      "Big Backside Lines",
      "Beach Break",
      "Overhead Beach Break",
      "Small Beach Break",
      "Aerial",
      "Big Wave Paddle-In",
      "Big Wave Tow-In",
      "Pool Tube",
      "Pool Frontside Lines",
      "Pool Backside Lines",
      "Pool Aerial",
    ]);
  });

  it("renders every modality when all are empty, default Open men", () => {
    const html = renderToStaticMarkup(
      createElement(RankingsSection, { locale: "en", editions: new Map(), basePath: "/" }),
    );
    expect(html).toContain('id="rankings"');
    expect(html).toContain('data-division="OPEN_M"');
    for (const slug of ["tube", "aerial", "big-wave-paddle-in", "small-beach-break", "frontside-lines", "backside-lines", "pool-tube"]) {
      expect(html).toContain('data-testid="rankings-modality-' + slug + '"');
    }
    expect(html.match(/No points yet\./g)).toHaveLength(17);
    expect(html).toMatch(/division=MASTERS_60_W(&amp;|&)?#rankings/);
  });

  it("filters by the chosen division", () => {
    const html = renderToStaticMarkup(
      createElement(RankingsSection, { locale: "pt", editions: new Map(), division: "U18_W", basePath: "/pt/ranking" }),
    );
    expect(html).toContain('data-division="U18_W"');
    expect(html).toContain("/pt/ranking?division=U18_W#rankings");
  });

  it("points the top menu Rankings item at the Home section, in EN and PT", () => {
    expect(HEADER_LINKS[0]).toEqual({ href: "/", label: "Leaderboard" });
    expect(localeHref("/#rankings", "/pt/rules")).toBe("/pt#rankings");
    expect(localeHref("/#rankings", "/rules")).toBe("/#rankings");
  });
});
