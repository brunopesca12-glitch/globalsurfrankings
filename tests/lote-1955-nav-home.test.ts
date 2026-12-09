import { readFileSync, existsSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/image", () => ({ default: () => null }));
vi.mock("@/components/LocaleSwitch", () => ({
  LocaleHref: ({ href, children }: { href: string; children: unknown }) => createElement("a", { href }, children as never),
}));

import nextConfig from "../next.config";
import { HomeRanking } from "@/components/HomeRanking";
import { FOOTER_LINKS, HEADER_LINKS, SITEMAP_PATHS } from "@/lib/public-site";
import { judgingClose, submissionClose } from "@/lib/iso-week";
import { isBoardDropOpen } from "@/lib/board-drop";
import { WEEK_SCHEDULE_SHORT_EN, WEEK_SCHEDULE_SHORT_PT, weekSchedule } from "@/lib/week-close-copy";

const src = (path: string) => readFileSync(path, "utf8");

describe("lote 09/12 19:55 · item 4: /lineup is gone", () => {
  it("has no page and no internal link to /lineup", () => {
    expect(existsSync("app/lineup/page.tsx")).toBe(false);
    for (const file of ["components/Header.tsx", "components/DuelStage.tsx", "app/judge/page.tsx", "components/light-ui.tsx", "lib/public-site.ts"]) {
      expect(src(file)).not.toMatch(/href[=:]\s*[{"`(]*["`]\/lineup/);
    }
  });
});

describe("item 3: Videos is Waves", () => {
  it("footer and sitemap use /waves and never show Videos", () => {
    expect(FOOTER_LINKS.map((link) => link.href)).toContain("/waves");
    expect(FOOTER_LINKS.map((link) => link.href)).not.toContain("/videos");
    expect(FOOTER_LINKS.find((link) => link.href === "/waves")?.label).toBe("Waves");
    expect(SITEMAP_PATHS).toContain("/waves");
    expect(SITEMAP_PATHS).not.toContain("/videos");
    expect(existsSync("app/waves/[id]/page.tsx")).toBe(true);
    expect(existsSync("app/videos")).toBe(false);
    expect(src("lib/i18n.ts")).not.toMatch(/videos(Title)?: "V[ií]deos"/);
  });

  it("301s the old /videos URLs", async () => {
    const rules = await nextConfig.redirects!();
    const find = (source: string) => rules.find((rule) => rule.source === source) as { destination: string; statusCode?: number } | undefined;
    expect(find("/videos")).toMatchObject({ destination: "/waves", statusCode: 301 });
    expect(find("/videos/:path*")).toMatchObject({ destination: "/waves/:path*", statusCode: 301 });
    expect(find("/pt/videos")).toMatchObject({ destination: "/pt/waves", statusCode: 301 });
    expect(find("/pt/videos/:path*")).toMatchObject({ destination: "/pt/waves/:path*", statusCode: 301 });
  });
});

describe("item 2: top menu", () => {
  it("is Rankings · Sub-rankings · Judge · How It Works, with no Waves item, and My Waves stays", () => {
    expect(HEADER_LINKS.map((link) => link.label)).toEqual(["Rankings", "Sub-rankings", "Judge", "How It Works"]);
    expect(src("components/Header.tsx")).toContain('data-testid="header-my-waves"');
    expect(src("components/Header.tsx")).toContain('grid grid-cols-4');
  });
});

describe("item 5: the three weekly clocks", () => {
  it("copy says what the code applies", () => {
    // ISO week 2026-W50: Monday 7 December 2026.
    expect(submissionClose(2026, 50).toISOString()).toBe("2026-12-12T02:59:59.999Z"); // Fri 11/12 23:59:59.999 UTC−03
    expect(judgingClose(2026, 50).toISOString()).toBe("2026-12-14T02:59:59.999Z"); // Sun 13/12 23:59:59.999 UTC−03
    expect(isBoardDropOpen(new Date("2026-12-14T14:59:59Z"))).toBe(false); // Mon 11:59 UTC−03
    expect(isBoardDropOpen(new Date("2026-12-14T15:00:00Z"))).toBe(true); // Mon 12:00 UTC−03
    for (const text of [weekSchedule("en"), WEEK_SCHEDULE_SHORT_EN]) {
      expect(text).toMatch(/Fri(day)?/);
      expect(text).toMatch(/Sun(day)?/);
      expect(text).toMatch(/Mon(day)?/);
      expect(text).toContain("12:00");
    }
    expect(weekSchedule("pt")).toContain("domingo às 23:59");
    expect(WEEK_SCHEDULE_SHORT_PT).toContain("seg 12:00");
  });

  it("is shown on /enter, /ranking and the menu", () => {
    expect(src("app/enter/page.tsx")).toContain('data-testid="week-schedule"');
    expect(src("app/ranking/page.tsx").split('data-testid="week-schedule"').length - 1).toBe(2);
    expect(src("components/Header.tsx")).toContain('data-testid="header-week-schedule"');
  });
});

describe("item 6 and 7: header name and home ranking title", () => {
  it("spells Global Surf Rankings in the header", () => {
    expect(src("components/Header.tsx")).toContain(">Global Surf Rankings</span>");
  });

  it("titles the home card Global Ranking on every tab and keeps World", () => {
    const html = renderToStaticMarkup(
      createElement(HomeRanking, {
        locale: "en",
        boards: [
          { slug: "world", name: "World", rows: [] },
          { slug: "best-tube", name: "Best Tube", rows: [] },
        ],
        division: "Men's Open",
        seeHref: "/ranking",
        seeLabel: "See full ranking",
        surferLabel: "Surfer",
      }),
    );
    expect(html).toContain("Global Ranking");
    expect(html).not.toContain("Season ranking");
    expect(html).toContain(">World<");
    expect(src("components/HomeRanking.tsx")).not.toContain("Season ranking");
  });
});
