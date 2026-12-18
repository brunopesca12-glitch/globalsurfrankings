import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { LeaguePortal } from "@/components/desktop/LeaguePortal";
import { HOME_VIDEOS } from "@/components/YouTubeEmbed";
import { VERDICT_JUDGE_QUORUM } from "@/lib/constitution";
import { judgingWeek } from "@/lib/iso-week";
import { FOOTER_LINKS } from "@/lib/public-site";
import { countPortalWeek, firstRankingInstant, portalWeekView, type PortalWeekCounts } from "@/lib/portal-week";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { href, ...props }, children),
}));

const BEFORE = new Date("2026-12-18T15:00:00.000Z");
const OPEN = new Date("2027-04-05T15:00:00.000Z");
const COUNTS: PortalWeekCounts = { waves: 186, placements: 1204, judges: 97 };

function portal(locale: "en" | "pt", now = BEFORE, counts: PortalWeekCounts = { waves: 0, placements: 0, judges: 0 }) {
  return renderToStaticMarkup(createElement(LeaguePortal, { locale, presenter: null, signedIn: false, now, counts }));
}

function between(html: string, start: string, end: string): string {
  const from = html.indexOf(start);
  const to = html.indexOf(end, from + start.length);
  return html.slice(from, to === -1 ? undefined : to);
}

describe("portal v2", () => {
  it("keeps the verdict quorum at 3 and leaves the leaderboard pages alone", () => {
    expect(VERDICT_JUDGE_QUORUM).toBe(3);
    for (const file of ["components/desktop/DesktopLeaderboard.tsx", "app/page.tsx", "app/pt/page.tsx", "vercel.json"]) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toContain("portal-week-strip");
      expect(source, file).not.toContain("data-portal=\"v2\"");
    }
    expect(readFileSync("app/page.tsx", "utf8")).toContain("DesktopLeaderboard");
    expect(readFileSync("app/pt/page.tsx", "utf8")).toContain("DesktopLeaderboard");
    expect(readFileSync("components/Footer.tsx", "utf8")).toContain("FOOTER_LINKS");
    expect(FOOTER_LINKS.map((link) => link.href)).toEqual([
      "/how-it-works",
      "/rules",
      "/constitution",
      "/audit",
      "/sponsors",
      "/faq",
      "/about",
    ]);
  });

  it("stacks the eight portal blocks and leaves the old footer menu outside the page", () => {
    const html = portal("en");
    const ids = ["portal-hero", "portal-week-strip", "portal-how", "waves-of-the-week", "portal-judges", "portal-season", "portal-nothing", "portal-brands"];
    let at = -1;
    for (const id of ids) {
      const next = html.indexOf(`data-testid="${id}"`);
      expect(next, id).toBeGreaterThan(at);
      at = next;
    }
    expect(html).not.toContain('data-testid="portal-videos"');
    expect(html).not.toContain("min-h-screen");
    expect(html).not.toContain("100vh");
    expect(html).toContain("max-w-[1280px]");
    expect(html).toContain("pt-[96px]");
    expect(html).toContain("text-[64px]");
    expect(html).toContain("text-[44px]");
    expect(html).toContain("text-[19px]");
    expect(html).toContain("text-[20px]");
    expect(html).toContain("rounded-[14px]");
    expect(html).toContain("rounded-[16px]");
    expect(html).toContain("border-[#E3E6E8]");
    expect(html).toContain("bg-[#C8FF3D]");
    expect(html).toContain("text-[#3D6B00]");
    expect(html).toContain("bg-[#0B2E4F]");
    expect(html).toContain("bg-[#0B2E1A]");
    expect(readFileSync("components/desktop/LeaguePortal.tsx", "utf8")).not.toMatch(/min-h-\[|100vh|min-h-screen/);
  });

  it("embeds the three YouTube films in their own sections, lazy and without autoplay", () => {
    const html = portal("en");
    expect(html.split("usqp0f6_xaw").length - 1).toBe(1);
    expect(html.split("zHsmimI_Dp0").length - 1).toBe(1);
    expect(html.split("L2Li5sLPi8k").length - 1).toBe(1);
    for (const id of [HOME_VIDEOS.howItWorks, HOME_VIDEOS.howJudging, HOME_VIDEOS.howSponsorship]) {
      expect(html).toContain(`https://www.youtube-nocookie.com/embed/${id}?`);
    }
    expect(html).not.toMatch(/autoplay=1|autoplay=true/);
    expect(html).toContain('loading="lazy"');
    expect(html.indexOf("portal-video-how")).toBeLessThan(html.indexOf("portal-week-strip"));
    expect(html.indexOf("portal-video-judging")).toBeGreaterThan(html.indexOf('data-testid="portal-judges"'));
    expect(html.indexOf("portal-video-judging")).toBeLessThan(html.indexOf('data-testid="portal-season"'));
    expect(html.indexOf("portal-video-sponsor")).toBeGreaterThan(html.indexOf('data-testid="portal-brands"'));
    const hero = between(html, 'data-testid="portal-hero-video"', 'data-testid="portal-week-strip"');
    expect(hero).not.toContain("<figcaption");
    expect(hero).not.toContain("What is GSR");
    const judging = between(html, 'data-testid="portal-video-judging"', 'data-testid="portal-college-1"');
    expect(judging).not.toContain("<figcaption");
    expect(judging).not.toContain("<p");
  });

  it("plays the enveloped wave with no HTML overlay and a GSR mark on both navy cards", () => {
    const html = portal("en", OPEN, COUNTS);
    const video = between(html, 'data-testid="portal-week-video"', "</video>");
    expect(video).toContain("/media/showcase/pool?id=gd93proofwave1");
    expect(video).toContain('data-enveloped="art32"');
    expect(video).toContain("muted");
    expect(video).toMatch(/\bautoplay\b|\bautoPlay\b/);
    expect(video).toContain("loop");
    expect(video).toMatch(/\bplaysinline\b|\bplaysInline\b/);
    expect(video).not.toContain("<span");
    expect(video).not.toContain("<p");
    expect(video).not.toContain("figcaption");
    expect(video).not.toContain("controls");
    expect(video).not.toMatch(/scaleX|rotateY|hflip|vflip|transform/);
    const cover = between(html, 'data-testid="week-cover"', 'data-testid="portal-week-video"');
    const back = between(html, 'data-testid="week-back-cover"', "portal-judges");
    expect(cover).toContain(">GSR<");
    expect(back).toContain(">GSR<");
    expect(cover).toContain("bg-[#0B2E4F]");
    expect(back).toContain("bg-[#0B2E4F]");
    expect(html.split('data-testid="portal-week-player"').length - 1).toBe(1);
  });

  it("shows the first ranking date before the season, then the live week and the 43-week chart", () => {
    const early = portalWeekView(BEFORE, COUNTS);
    expect(early.beforeFirst).toBe(true);
    expect(early.weekNumber).toBeNull();
    expect(early.weekTotal).toBe(43);
    expect(early.marks).toHaveLength(43);
    expect(early.marks.every((mark) => mark === "ahead")).toBe(true);
    expect(early.firstRankingIso).toBe("2027-01-04");
    expect(firstRankingInstant().toISOString()).toBe("2027-01-04T15:00:00.000Z");

    const quiet = portal("en", BEFORE, COUNTS);
    expect(quiet).toContain("First ranking: 4 January 2027, 12:00 (UTC−03)");
    expect(quiet).toContain("First ranking · 4 January");
    expect(quiet).not.toContain("Week 14 of 43");
    expect(quiet.match(/data-state="ahead"/g)).toHaveLength(43);

    const liveNow = new Date("2027-01-02T18:00:00.000Z");
    let cursor = liveNow;
    while (portalWeekView(cursor).weekNumber !== 14) {
      cursor = new Date(cursor.getTime() + 7 * 24 * 60 * 60 * 1000);
      if (cursor.getUTCFullYear() > 2027) throw new Error("week 14 not found");
    }
    const live = portalWeekView(cursor, COUNTS);
    expect(live.weekNumber).toBe(14);
    expect(live.coverWeek).toBe(13);
    expect(live.marks.filter((mark) => mark === "done")).toHaveLength(13);
    expect(live.marks.filter((mark) => mark === "current")).toHaveLength(1);
    expect(live.marks.filter((mark) => mark === "ahead")).toHaveLength(29);
    const board = portal("en", cursor, COUNTS);
    expect(board).toContain("Season One · Week 14 of 43");
    expect(board).toContain("Next ranking: Monday 12:00 (UTC−03)");
    expect(board).toContain(">186<");
    expect(board).toContain("1,204");
    expect(board).toContain(">97<");
    expect(board).toContain("WEEK 13 · SEASON 2027");
    expect(board.match(/data-state="done"/g)).toHaveLength(13);
    expect(board.match(/data-state="current"/g)).toHaveLength(1);

    const pt = portal("pt", BEFORE, { waves: 0, placements: 1204, judges: 0 });
    expect(pt).toContain("Primeiro ranking: 4 de janeiro de 2027, 12:00 (UTC−03)");
    expect(pt).toContain("1.204");
    expect(pt).toContain("Como funciona");
    expect(pt).toContain("Quem julga");
    expect(pt).toContain("Para as marcas");
    expect(pt).toContain("Nada para acreditar. Tudo para verificar.");
    expect(pt).not.toContain("How it works");
    expect(pt).not.toContain("For brands");
    expect(pt).not.toMatch(/verificável|auditável|verifiable|auditable|can be checked/i);
  });

  it("draws four step cards, five colleges and three seats instead of text lists", () => {
    const html = portal("en");
    for (let n = 1; n <= 4; n += 1) expect(html).toContain(`data-testid="portal-step-${n}"`);
    for (let n = 1; n <= 5; n += 1) expect(html).toContain(`data-testid="portal-college-${n}"`);
    expect(html).toContain("Judge three waves");
    expect(html).toContain("Your wave goes out");
    expect(html).not.toContain("<ol");
    expect(html).toContain("Founding Presenter");
    expect(html).toContain("Modality Presenter");
    expect(html).toContain("Sub-ranking sponsor");
    expect(html).toContain('href="/sponsors"');
    expect(html).toContain("84%");
    expect(html).toContain("78%");
    expect(html).toContain("16%");
    expect(html).toContain('href="/constitution"');
    expect(html).toContain('href="/audit"');
    const pt = portal("pt");
    expect(pt).toContain('href="/pt/sponsors"');
    expect(pt).toContain('href="/pt/constitution"');
    expect(pt).toContain('href="/audit"');
    expect(pt).toContain("Apresentador fundador");
    expect(pt).toContain("Público");
    expect(pt).toContain("Lendas");
  });

  it("counts the open week from the public log", () => {
    const week = { isoYear: 2027, isoWeek: 1 };
    const events = [
      { type: "submission", content: JSON.stringify({ entry: "a", round: week }) },
      { type: "submission", content: JSON.stringify({ entry: "b", round: week }) },
      { type: "submission", content: JSON.stringify({ entry: "c", round: { isoYear: 2027, isoWeek: 2 } }) },
      { type: "wave_withdrawal", content: JSON.stringify({ entry: "b", reason: "withdrawn" }) },
      {
        type: "ballot_commitment",
        content: JSON.stringify({ action: "vote", commitment: "one", count: 3, replaces: null, round: week }),
      },
      {
        type: "ballot_commitment",
        content: JSON.stringify({ action: "change", commitment: "two", count: 4, replaces: "one", round: week }),
      },
      {
        type: "ballot_commitment",
        content: JSON.stringify({ action: "vote", commitment: "three", count: 2, replaces: null, round: week }),
      },
    ];
    expect(countPortalWeek(events, week)).toEqual({ waves: 1, placements: 6, judges: 2 });
    const opened = [
      ...events,
      {
        type: "ballot_opening",
        content: JSON.stringify({
          judge: "ada",
          round: week,
          ballot: JSON.stringify({ items: [{ place: 1 }, { place: 2 }, { place: 3 }] }),
        }),
      },
      {
        type: "ballot_opening",
        content: JSON.stringify({
          judge: "ada",
          round: week,
          ballot: JSON.stringify({ items: [{ place: 1 }, { place: 2 }] }),
        }),
      },
      {
        type: "ballot_opening",
        content: JSON.stringify({
          judge: "bea",
          round: { ...week, contest: { theme: "pool" } },
          ballot: JSON.stringify({ items: [{ place: 1 }] }),
        }),
      },
    ];
    expect(countPortalWeek(opened, week)).toEqual({ waves: 1, placements: 3, judges: 2 });
    expect(countPortalWeek(events, null)).toEqual({ waves: 0, placements: 0, judges: 0 });
    expect(judgingWeek(BEFORE).isoYear).toBeGreaterThan(2020);
  });
});
