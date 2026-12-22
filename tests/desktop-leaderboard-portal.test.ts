import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import nextConfig from "../next.config";
import { DesktopLeaderboard } from "@/components/desktop/DesktopLeaderboard";
import { FirstVisitBanner } from "@/components/desktop/FirstVisitBanner";
import { LeaguePortal } from "@/components/desktop/LeaguePortal";
import { canonicalSurfRedirect } from "@/lib/canonical-host";
import type { RankingRow } from "@/lib/data";
import {
  globalTable,
  modalityWeekTable,
  seasonBoardWeekCount,
  seasonMondayCount,
  weekInProgress,
  type WeekPoint,
} from "@/lib/desktop-leaderboard";
import { FIRST_VISIT_COOKIE, firstVisitCookieWrite, firstVisitSeen } from "@/lib/first-visit";
import { emptyPresenterSeat, readFoundingPresenter, type FoundingPresenter } from "@/lib/founding-presenter";

vi.mock("@/app/actions/subranking-picks", () => ({
  createSubRanking: async () => ({ ok: false, error: "signIn" }),
  joinCrew: async () => ({ ok: false, error: "signIn" }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { href, ...props }, children),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ refresh: () => undefined }),
}));

const presenter: FoundingPresenter = { name: "Pacifico", color: "#112233", logoSrc: "/brands/pacifico.svg" };

function athlete(partial: Partial<RankingRow> & Pick<RankingRow, "athleteId" | "displayName" | "points">): RankingRow {
  return {
    slug: partial.athleteId,
    verification: "NONE",
    verifiedAt: null,
    city: null,
    hashtags: [],
    results: 1,
    publicProfile: true,
    clipEntryId: null,
    ...partial,
  } as RankingRow;
}

function editions() {
  const tube = new Map<string, RankingRow>([
    ["a", athlete({ athleteId: "a", displayName: "Ada Lane", points: 12 })],
    ["b", athlete({ athleteId: "b", displayName: "Bea Coast", points: 4 })],
  ]);
  const aerial = new Map<string, RankingRow>([["a", athlete({ athleteId: "a", displayName: "Ada Lane", points: 3 })]]);
  return new Map([
    ["tube:OPEN:M", tube],
    ["aerial:OPEN:M", aerial],
  ]);
}

function board(locale: "en" | "pt", theme?: string, seat: FoundingPresenter | null = null) {
  return renderToStaticMarkup(
    createElement(DesktopLeaderboard, {
      locale,
      editions: editions(),
      weekPoints: [{ athleteId: "a", modality: "tube", week: 1, points: 8 }] satisfies WeekPoint[],
      tags: [{ tag: "saopaulo", participants: 4 }],
      theme,
      signedIn: false,
      presenter: seat,
      now: new Date("2027-01-02T18:00:00.000Z"),
    }),
  );
}

describe("desktop leaderboard and portal", () => {
  it("counts 43 Mondays and leaves the current week unmarked before the season", () => {
    expect(seasonMondayCount()).toBe(43);
    expect(seasonBoardWeekCount()).toBeGreaterThan(40);
    expect(weekInProgress(new Date("2026-12-18T15:00:00.000Z"))).toBeNull();
    expect(weekInProgress(new Date("2027-01-02T18:00:00.000Z"))).toBe(1);
    expect(weekInProgress(new Date("2027-11-02T18:00:00.000Z"))).toBeNull();
  });

  it("builds a crown row per modality, with the strongest cell marked", () => {
    const rows = globalTable(editions(), "OPEN", "M");
    expect(rows.map((row) => row.name)).toEqual(["Ada Lane", "Bea Coast"]);
    expect(rows[0]?.total).toBe(15);
    expect(rows[0]?.strongest).toBe("tube");
    expect(rows[1]?.strongest).toBe("tube");
    const weeks = modalityWeekTable(editions(), "tube", "OPEN", "M", [{ athleteId: "a", modality: "tube", week: 1, points: 8 }], 3);
    expect(weeks[0]?.weeks[0]).toBe(8);
    expect(weeks[0]?.topTen).toBe(true);
    expect(weeks[0]?.total).toBe(12);
  });

  it("opens on the crown in English and Portuguese, with the same chrome", () => {
    const en = board("en");
    const pt = board("pt");
    expect(en).toContain("Global Surfer of the Year");
    expect(en).toContain('data-testid="what-is-gsr"');
    expect(en).toContain('href="/league"');
    expect(en).toContain("What is GSR?");
    expect(en).toContain('data-testid="global-table"');
    expect(en).toContain("Ada Lane");
    expect(en).toContain("Ada Lane");
    expect(en).toContain("bg-[#c8ff3d]");
    expect(en).toContain("Every title");
    expect(en).toContain('data-testid="title-card-pool-tube"');
    expect(en).toContain('data-testid="subranking-search"');
    expect(en).toContain("Find a Spot or a Crew");
    expect(en).toContain("md:text-[64px]");
    expect(en).toContain("md:px-20");
    expect(en).toContain("h-[52px]");
    expect(en).toContain("text-[19px]");
    expect(en).toContain("text-[22px]");
    expect(en).toContain("rounded-[14px]");
    expect(pt).toContain("O que é a GSR?");
    expect(pt).toContain('href="/pt/league"');
    expect(pt).toContain("Cada título");
    expect(pt).toContain("Achar um Spot ou um Crew");
    expect(pt).not.toContain("What is GSR?");
  });

  it("turns modality columns into weeks and marks the week in progress", () => {
    const html = board("en", "tube");
    expect(html).toContain('data-testid="modality-table"');
    expect(html).toContain(">W1");
    expect(html).toContain(">W2<");
    expect(html).toContain('data-testid="week-in-progress"');
    expect(html).toContain("in progress");
    expect(html).toContain('data-top10="true"');
    expect(html).toContain("font-bold");
    const pt = board("pt", "tube");
    expect(pt).toContain("em andamento");
    expect(pt).toContain("Tube Rider of the Year");
  });

  it("hides the founding presenter until the seat is filled, then limits the brand color", () => {
    expect(emptyPresenterSeat("")).toBe(true);
    expect(emptyPresenterSeat("[YOUR BRAND]")).toBe(true);
    expect(emptyPresenterSeat("  [your brand] ")).toBe(true);
    expect(readFoundingPresenter({} as NodeJS.ProcessEnv)).toBeNull();
    const env = {
      NODE_ENV: "test",
      GSR_FOUNDING_PRESENTER_NAME: "Pacifico",
      GSR_FOUNDING_PRESENTER_COLOR: "#112233",
      GSR_FOUNDING_PRESENTER_LOGO: "/brands/pacifico.svg",
    } satisfies NodeJS.ProcessEnv;
    expect(readFoundingPresenter(env)).toEqual(presenter);
    expect(readFoundingPresenter({ NODE_ENV: "test", GSR_FOUNDING_PRESENTER_NAME: "[YOUR BRAND]" })).toBeNull();

    const empty = board("en", undefined, null);
    expect(empty).not.toContain('data-testid="founding-presenter-strip"');
    expect(empty).not.toContain("PRESENTED BY");
    expect(empty).not.toContain("[YOUR BRAND]");
    expect(empty).not.toContain("Pacifico");

    const filled = board("en", "aerial", presenter);
    expect(filled).toContain('data-testid="founding-presenter-strip"');
    expect(filled).toContain("GLOBAL SURF RANKINGS · PRESENTED BY · Pacifico");
    expect(filled).toContain("background-color:#112233");
    expect(filled).toContain('data-testid="founding-presenter-logo"');
    expect(filled).toContain('src="/brands/pacifico.svg"');
    expect(filled).toContain("object-contain");
    expect(filled).toContain('data-testid="presenter-suffix"');
    expect(filled).toContain("PRESENTED BY");
    expect(filled).toContain("text-decoration-color:#112233");
    expect(filled).toContain("Aerialist of the Year");
    const tabs = filled.slice(filled.indexOf('data-testid="leaderboard-tabs"'), filled.indexOf('data-testid="leaderboard-scope"'));
    expect(tabs).not.toContain("#112233");
    expect(tabs).toContain("bg-[#C8FF3D]");

    const portal = renderToStaticMarkup(createElement(LeaguePortal, { locale: "en", presenter, signedIn: false }));
    expect(portal).not.toContain('data-testid="founding-presenter-strip"');
    expect(portal).toContain("Global Surf Rankings presented by Pacifico");
    expect(portal).not.toContain("#112233");
    expect(portal).not.toContain("[YOUR BRAND]");
    const quiet = renderToStaticMarkup(createElement(LeaguePortal, { locale: "pt", presenter: null, signedIn: true }));
    expect(quiet).not.toContain("apresentado por");
    expect(quiet).not.toContain("[YOUR BRAND]");
    expect(quiet).toContain('href="/pt/enter"');
    expect(quiet).toContain("Nada para acreditar");
    expect(quiet).toContain("84%");
    expect(quiet).toContain("43 semanas");
  });

  it("shows the first-visit banner once, and not after the cookie is set", () => {
    expect(firstVisitSeen(undefined)).toBe(false);
    expect(firstVisitSeen("1")).toBe(true);
    expect(firstVisitCookieWrite()).toContain(`${FIRST_VISIT_COOKIE}=1`);
    const first = renderToStaticMarkup(createElement(FirstVisitBanner, { locale: "en", seen: false }));
    expect(first).toContain("New here? See how GSR works");
    expect(first).toContain('href="/league"');
    expect(first).toContain("h-[34px]");
    expect(first).toContain('data-testid="first-visit-dismiss"');
    expect(first).toContain("×");
    const again = renderToStaticMarkup(createElement(FirstVisitBanner, { locale: "en", seen: true }));
    expect(again).toBe("");
    const pt = renderToStaticMarkup(createElement(FirstVisitBanner, { locale: "pt", seen: false }));
    expect(pt).toContain("Primeira vez aqui? Veja como a GSR funciona");
    expect(pt).toContain('href="/pt/league"');
  });

  it("redirects /leaderboard and the apex host, and leaves staging, preview, and localhost", async () => {
    const rules = await nextConfig.redirects!();
    const find = (source: string) => rules.find((rule) => rule.source === source && !("has" in rule && rule.has));
    expect(find("/leaderboard")).toMatchObject({ destination: "/", statusCode: 301 });
    expect(find("/pt/leaderboard")).toMatchObject({ destination: "/", statusCode: 301 });
    const apex = rules.filter((rule) => "has" in rule && rule.has?.some((item) => item.value === "globalsurfrankings.com"));
    expect(apex.some((rule) => rule.destination === "https://gsr.surf/:path*" && rule.statusCode === 301)).toBe(true);
    expect(apex.some((rule) => rule.destination === "https://gsr.surf" && rule.statusCode === 301)).toBe(true);
    expect(rules.some((rule) => "has" in rule && rule.has?.some((item) => item.value === "www.globalsurfrankings.com"))).toBe(true);
    expect(rules.some((rule) => "has" in rule && rule.has?.some((item) => String(item.value).includes("staging")))).toBe(false);

    expect(canonicalSurfRedirect("globalsurfrankings.com", "/league", "?ref=bio")).toBe("https://gsr.surf/league?ref=bio");
    expect(canonicalSurfRedirect("www.globalsurfrankings.com", "/pt", "")).toBe("https://gsr.surf/pt");
    expect(canonicalSurfRedirect("WWW.GlobalSurfRankings.com:443", "/", "?a=1")).toBe("https://gsr.surf/?a=1");
    for (const host of ["staging.gsr.surf", "gsr.surf", "localhost:3000", "globalsurfrankings-git-staging-team.vercel.app", "preview.vercel.app"]) {
      expect(canonicalSurfRedirect(host, "/league", "?x=1")).toBeNull();
    }
  });

  it("keeps the enveloped week video free of HTML overlays and flips", () => {
    const portal = renderToStaticMarkup(createElement(LeaguePortal, { locale: "en", presenter: null, signedIn: false }));
    const start = portal.indexOf('data-testid="portal-week-video"');
    const slice = portal.slice(start, portal.indexOf("</video>", start));
    expect(slice).toContain('data-enveloped="art32"');
    expect(slice).toContain("/media/showcase/pool?id=gd93proofwave1");
    expect(slice).not.toContain("<figcaption");
    expect(slice).not.toContain("controls");
    expect(slice).not.toMatch(/scaleX|rotateY|hflip|vflip|transform/);
    expect(slice).toContain("muted");
    expect(slice).toContain("loop");
    const hero = portal.slice(portal.indexOf('data-testid="portal-hero-video"'), portal.indexOf('data-testid="portal-week-strip"'));
    expect(hero).toContain("youtube-nocookie.com/embed/usqp0f6_xaw");
    expect(hero).not.toContain("data-enveloped");
    expect(hero).not.toContain("<figcaption");
    expect(portal).not.toContain('data-testid="portal-videos"');
    expect(portal).toContain("text-[64px]");
    expect(portal).toContain("text-[44px]");
  });
});
