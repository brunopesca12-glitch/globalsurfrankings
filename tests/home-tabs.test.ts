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

const EMPTY_NAMES = THEMES.map((theme) => theme.name);

describe("home ranking tabs", () => {
  it("keeps the Season One card when no modality has a result", () => {
    const en = html(createElement(HomeBoard, { locale: "en", signedIn: false, editions: new Map() }));
    const pt = html(createElement(HomeBoard, { locale: "pt", signedIn: false, editions: new Map() }));
    const enDate = seasonStatus(new Date(), "en").date;
    const ptDate = seasonStatus(new Date(), "pt").date;
    expect(tabs(en)).toBe(0);
    expect(tabs(pt)).toBe(0);
    expect(en).toContain(`Season One opens ${enDate}. Be the first.`);
    expect(pt).toContain(`A Season One abre em ${ptDate}. Seja o primeiro.`);
    for (const name of EMPTY_NAMES) {
      expect(en).not.toContain(name);
      expect(pt).not.toContain(THEMES.find((theme) => theme.name === name)!.namePt);
    }
  });

  it("shows only the modality that has a real result, with no tab bar", () => {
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
    expect(tabs(en)).toBe(0);
    expect(tabs(pt)).toBe(0);
    expect(en).toContain("Best Tube");
    expect(en).toContain("Kai Tube");
    expect(en).not.toContain("Season One opens");
    expect(en).not.toContain("Be the first.");
    expect(pt).toContain("Melhor Tubo");
    expect(pt).toContain("Kai Tubo");
    expect(pt).not.toContain("A Season One abre");
    expect(pt).not.toContain("Seja o primeiro.");
    for (const theme of THEMES) {
      if (theme.slug === "best-tube") continue;
      expect(en).not.toContain(theme.name);
      expect(pt).not.toContain(theme.namePt);
    }
  });

  it("opens a tab only for each modality that has a result", () => {
    const page = html(
      createElement(HomeBoard, {
        locale: "en",
        signedIn: false,
        editions: editions({ "best-tube": "Kai Tube", "wave-pool": "Kai Pool" }),
      }),
    );
    expect(tabs(page)).toBe(2);
    expect(page).toContain("Best Tube");
    expect(page).toContain("Wave Pool");
    expect(page).toContain("Kai Tube");
    expect(page).not.toContain("Kai Pool");
    expect(page).not.toContain("Season One opens");
    for (const theme of THEMES) {
      if (theme.slug === "best-tube" || theme.slug === "wave-pool") continue;
      expect(page).not.toContain(theme.name);
    }
  });
});
