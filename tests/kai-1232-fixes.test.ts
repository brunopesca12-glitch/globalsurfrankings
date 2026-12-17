import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Kai 09/12 12:32", () => {
  it("shows three columns on /ranking, Global first and highlighted, modalities linked below", () => {
    const page = readFileSync("app/ranking/page.tsx", "utf8");
    expect(page).toContain("boards.slice(0, 3).map");
    expect(page).toContain('data-testid="ranking-modalities"');
    expect(page).toContain("boards.slice(1).map");
  });

  it("keeps the season note that matches the code rule (best ten weekly scores, lib/season-rank.ts)", () => {
    expect(readFileSync("lib/season-rank.ts", "utf8")).toContain("SEASON_COUNTING_WEEKS = 10");
  });

  it("does not stamp Strongest as a draft on the athlete card", () => {
    const page = readFileSync("app/athlete/[slug]/page.tsx", "utf8");
    expect(page).not.toContain("DraftTag");
    expect(page).toContain('data-testid={label === "Strongest" || label === "Ponto forte" ? "athlete-strongest" : "athlete-points"}');
  });

  it("labels the About repository link just GitHub", () => {
    const about = readFileSync("components/AboutManifesto.tsx", "utf8");
    expect(about).not.toMatch(/Code on GitHub|Código no GitHub/);
    expect(about.match(/code: "GitHub",/g)).toHaveLength(2);
  });
});
