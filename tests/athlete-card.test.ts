import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { athletePagePath, strongestModality, visitorWaves } from "@/lib/athlete-card";
import type { RankingRow } from "@/lib/data";

function row(points: number): RankingRow {
  return { points } as unknown as RankingRow;
}

describe("unified athlete page (Bruno 09/12 10:25)", () => {
  it("builds one public address per athlete", () => {
    expect(athletePagePath("kai-pool")).toBe("/athlete/kai-pool");
  });

  it("names the modality with the most season points as strongest", () => {
    const editions = new Map<string, Map<string, RankingRow>>([
      ["wave-pool:OPEN:M", new Map([["a", row(40)]])],
      ["tube:OPEN:M", new Map([["a", row(25)]])],
      ["tube:MASTER:M", new Map([["a", row(20)]])],
    ]);
    expect(strongestModality(editions, "a", ["wave-pool", "tube"])).toBe("tube");
    expect(strongestModality(editions, "b", ["wave-pool", "tube"])).toBeNull();
  });

  it("shows placed waves and only counts unjudged ones, with no modality", () => {
    const entries = [
      { id: "1", status: "PLACED", isoYear: 2026, isoWeek: 48, placement: { place: 2 } },
      { id: "2", status: "SUBMITTED", isoYear: 2026, isoWeek: 50, placement: null },
      { id: "3", status: "SUBMITTED", isoYear: 2026, isoWeek: 50, placement: null },
      { id: "4", status: "REFUSED", isoYear: 2026, isoWeek: 49, placement: null },
    ];
    const waves = visitorWaves(entries);
    expect(waves.placed.map((entry) => entry.id)).toEqual(["1"]);
    expect(waves.entered).toEqual([{ isoYear: 2026, isoWeek: 50, count: 2 }]);
  });

  it("keeps private profiles away from visitors and shows only the card", () => {
    const page = readFileSync("app/athlete/[slug]/page.tsx", "utf8");
    expect(page).toContain("if (!access.publicProfile && !owner) notFound()");
    expect(page).toContain("<AthleteProfileView");
    expect(page).not.toContain("<ProfilePanel");
    expect(page).not.toContain("<WavesPanel");
    expect(page).toContain('athleteCardPngPath(slug, "og"');
  });

  it("keeps /profile as the owner edit page; /my-waves stays in the top bar", () => {
    expect(readFileSync("app/my-waves/page.tsx", "utf8")).toContain("<WavesPanel");
    expect(readFileSync("app/profile/page.tsx", "utf8")).toContain("<ProfilePanel");
    const header = readFileSync("components/Header.tsx", "utf8");
    expect(header).toContain('data-testid="header-my-waves"');
    expect(header).toContain("athletePagePath(viewer.slug)");
  });

  it("copies the short public link from the card page", () => {
    const view = readFileSync("components/athlete/AthleteProfileView.tsx", "utf8");
    expect(view).toContain("navigator.clipboard.writeText");
    expect(view).toContain("https://gsr.surf/");
  });

  it("previews a private profile without the name", () => {
    const og = readFileSync("app/athlete/[slug]/opengraph-image.tsx", "utf8");
    expect(og).toContain("getAthleteCard");
    expect(og).toContain("The best wave wins.");
  });
});
