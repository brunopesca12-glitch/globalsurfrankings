import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HomeBoard } from "@/components/HomeBoard";
import { THEMES } from "@/lib/catalogue";
import type { RankingRow } from "@/lib/data";
import { seasonStatus } from "@/lib/season-status";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

function html(node: ReactNode): string {
  return renderToStaticMarkup(createElement(() => node));
}

function row(name: string, points: number): RankingRow {
  return {
    athleteId: name,
    displayName: name,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    verification: "VERIFIED",
    verifiedAt: null,
    city: null,
    hashtags: [],
    points,
    results: 1,
    publicProfile: false,
    clipEntryId: null,
  };
}

function editions(namesBySlug: Record<string, string>): Map<string, Map<string, RankingRow>> {
  const map = new Map<string, Map<string, RankingRow>>();
  for (const [slug, name] of Object.entries(namesBySlug)) {
    const athlete = row(name, 80);
    map.set(`${slug}:OPEN:M`, new Map([[athlete.athleteId, athlete]]));
  }
  return map;
}

function tabs(page: string): number {
  return page.match(/role="tab"/g)?.length ?? 0;
}

describe("home ranking tabs", () => {
  it("shows the example ranking and the season strip when no modality has a result", () => {
    const en = html(createElement(HomeBoard, { locale: "en", signedIn: false, editions: new Map() }));
    const pt = html(createElement(HomeBoard, { locale: "pt", signedIn: false, editions: new Map() }));
    const ptDate = seasonStatus(new Date(), "pt").date;
    expect(tabs(en)).toBe(THEMES.length + 1);
    expect(tabs(pt)).toBe(THEMES.length + 1);
    expect(en).toContain("Example layout. No real data yet.");
    expect(en).toContain("Surfer");
    expect(en).toContain("Season One opens on January 1, 2027.");
    expect(en).toContain("Be the first.");
    expect(pt).toContain("Exemplo de layout. Ainda sem dados reais.");
    expect(pt).toContain(`A Season One abre em ${ptDate}.`);
    expect(pt).toContain("Seja o primeiro.");
    for (const theme of THEMES) {
      expect(en).toContain(theme.name);
      expect(pt).toContain(theme.namePt);
    }
  });

  it("shows the real row for the open modality and keeps the season strip", () => {
    const en = html(
      createElement(HomeBoard, {
        locale: "en",
        signedIn: false,
        editions: editions({ "best-tube": "Kai Tube" }),
      }),
    );
    const pt = html(
      createElement(HomeBoard, {
        locale: "pt",
        signedIn: false,
        editions: editions({ "best-tube": "Kai Tubo" }),
      }),
    );
    expect(tabs(en)).toBe(THEMES.length + 1);
    expect(en).toContain("Best Tube");
    expect(en).toContain("Kai Tube");
    expect(en).not.toContain("Example layout. No real data yet.");
    expect(en).toContain("Season One opens on January 1, 2027.");
    expect(en).toContain("Be the first.");
    expect(pt).toContain("Melhor Tubo");
    expect(pt).toContain("Kai Tubo");
    expect(pt).not.toContain("Exemplo de layout. Ainda sem dados reais.");
    expect(en).not.toContain("Kai Tubo");
  });

  it("opens on the Season World Ranking, which adds every modality (Bruno 09/12 10:02)", () => {
    const page = html(
      createElement(HomeBoard, {
        locale: "en",
        signedIn: false,
        editions: editions({ "best-tube": "Kai Tube", "wave-pool": "Kai Pool" }),
      }),
    );
    expect(tabs(page)).toBe(THEMES.length + 1);
    expect(page).toContain("Best Tube");
    expect(page).toContain("Pool Ride");
    expect(page).toContain("Kai Tube");
    expect(page).toContain("Kai Pool");
    expect(page).toContain("Season World Ranking");
    expect(page).toMatch(/aria-selected="true"[^>]*>World</);
    expect(page).toContain("Season One opens on January 1, 2027.");
  });
});
