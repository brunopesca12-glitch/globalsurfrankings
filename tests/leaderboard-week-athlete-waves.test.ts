import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { AthleteProfileView } from "@/components/athlete/AthleteProfileView";
import { AthleteRankedWaves } from "@/components/athlete/AthleteRankedWaves";
import { DesktopLeaderboard } from "@/components/desktop/DesktopLeaderboard";
import { EveryTitleStrip } from "@/components/desktop/EveryTitleStrip";
import { FullRankingBoard } from "@/components/desktop/FullRankingBoard";
import { ThisWeekSection } from "@/components/desktop/ThisWeekSection";
import type { AthleteCardData } from "@/lib/athlete-card";
import {
  athleteMayWatchWave,
  bestWaveForAthlete,
  buildThisWeekBoard,
  emptyThisWeekBoard,
  fieldPlaceLabel,
  isPublishedRankedWave,
  THIS_WEEK_MODALITIES,
  type AthleteRankedWave,
  type PublishedWave,
} from "@/lib/published-waves";
import { DEFAULT_VERDICT_QUORUM } from "@/lib/receipt";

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

const AFTER_WEEK1 = new Date("2027-01-12T12:00:00.000Z");
const BEFORE_WEEK1 = new Date("2027-01-10T12:00:00.000Z");

function wave(partial: Partial<PublishedWave> & Pick<PublishedWave, "entryId" | "athleteId" | "displayName" | "weeklyPlace">): PublishedWave {
  return {
    slug: partial.slug ?? partial.athleteId,
    publicProfile: true,
    publicVideo: true,
    modality: "tube",
    category: "OPEN",
    sex: "M",
    isoYear: 2027,
    isoWeek: 1,
    week: 1,
    fieldSize: 12,
    points: 1000,
    videoUrl: `/media/entries/${partial.entryId}`,
    enveloped: false,
    createdAt: new Date("2026-12-01T00:00:00.000Z"),
    ...partial,
  };
}

function card(): AthleteCardData {
  return {
    handle: "ada-lane",
    name: "Ada Lane",
    subtitle: "Brazil · Open men",
    week: 1,
    weekLabel: "SEASON ONE · W1",
    rows: [],
    subrankings: [],
    rookie: false,
    footerLeft: "gsr.surf/ada-lane",
    footerRight: "Results from the public log",
    locale: "en",
  };
}

function ranked(partial: Partial<AthleteRankedWave> = {}): AthleteRankedWave {
  return {
    ...wave({ entryId: "wave-1", athleteId: "ada", displayName: "Ada Lane", weeklyPlace: 1 }),
    showVideo: true,
    playbackSrc: "/media/entries/wave-1",
    posterFrame: null,
    ...partial,
  };
}

describe("published wave rules", () => {
  it("keeps quorum at 3 and hides unpublished or pre-verdict waves", () => {
    expect(DEFAULT_VERDICT_QUORUM).toBe(3);
    expect(
      isPublishedRankedWave(
        { status: "SUBMITTED", placement: null, weeklyPlace: null, isoYear: 2027, isoWeek: 1, holdReason: "NONE" },
        AFTER_WEEK1,
      ),
    ).toBe(false);
    expect(
      isPublishedRankedWave(
        { status: "PLACED", placement: { place: 1 }, weeklyPlace: 1, isoYear: 2027, isoWeek: 1, holdReason: "NONE" },
        BEFORE_WEEK1,
      ),
    ).toBe(false);
    expect(
      isPublishedRankedWave(
        { status: "PLACED", placement: { place: 1 }, weeklyPlace: 1, isoYear: 2027, isoWeek: 1, holdReason: "QUORUM" },
        AFTER_WEEK1,
      ),
    ).toBe(false);
    expect(
      isPublishedRankedWave(
        { status: "PLACED", placement: { place: 1 }, weeklyPlace: 1, isoYear: 2027, isoWeek: 1, holdReason: "NONE" },
        AFTER_WEEK1,
      ),
    ).toBe(true);
  });

  it("maps unplayable seed hosts to a local demo clip", async () => {
    const { playableMediaSrc } = await import("@/lib/published-waves");
    expect(playableMediaSrc("https://video.gsr.surf/demo/tube/01")).toMatch(/^\/demo-waves\/.+\.mp4$/);
    expect(playableMediaSrc("/media/entries/wave-1")).toBe("/media/entries/wave-1");
  });

  it("labels weekly place against field size without changing points", () => {
    expect(fieldPlaceLabel(1, 12)).toBe("#1 of 12");
    expect(fieldPlaceLabel(1, 12, "pt")).toBe("#1 de 12");
    const source = readFileSync("lib/points.ts", "utf8");
    expect(source).toContain("Art. 19 weekly points");
    expect(readFileSync("lib/published-waves.ts", "utf8")).toContain("pointsForWave");
  });

  it("never opens a minor's video for a visitor", () => {
    expect(athleteMayWatchWave({ publicVideo: false, owner: false })).toBe(false);
    expect(athleteMayWatchWave({ publicVideo: false, owner: true })).toBe(true);
    expect(athleteMayWatchWave({ publicVideo: true, owner: false })).toBe(true);
  });
});

describe("athlete profile ranked waves", () => {
  it("lists published waves with player, modality, place, field, week, and points", () => {
    const html = renderToStaticMarkup(createElement(AthleteRankedWaves, { waves: [ranked()], locale: "en" }));
    expect(html).toContain('data-testid="athlete-ranked-waves"');
    expect(html).toContain('data-testid="athlete-wave-player"');
    expect(html).toContain("<video");
    expect(html).toContain("Tube");
    expect(html).toContain("Week 1");
    expect(html).toContain("#1 of 12");
    expect(html).toContain("1,000");
    expect(html).not.toMatch(/scaleX\(-1\)|hflip|vflip/);
  });

  it("hides the player when the video is not public, and shows an empty state with no unpublished waves", () => {
    const hidden = renderToStaticMarkup(
      createElement(AthleteRankedWaves, {
        waves: [ranked({ showVideo: false, playbackSrc: null, publicVideo: false, publicProfile: false })],
        locale: "en",
      }),
    );
    expect(hidden).toContain('data-testid="athlete-wave-private"');
    expect(hidden).not.toContain('data-testid="athlete-wave-player"');
    const empty = renderToStaticMarkup(createElement(AthleteProfileView, { data: card(), locale: "en", waves: [] }));
    expect(empty).toContain("No published waves yet.");
    expect(empty).not.toContain("Awaiting verdict");
  });

  it("keeps private profiles closed to visitors and loads only published waves", () => {
    const page = readFileSync("app/athlete/[slug]/page.tsx", "utf8");
    expect(page).toContain("if (!access.publicProfile && !owner) notFound()");
    expect(page).toContain("loadAthleteRankedWaves");
    const loader = readFileSync("lib/published-waves.ts", "utf8");
    expect(loader).toContain("isPublishedRankedWave");
    expect(loader).toContain("judgingHasClosed");
    expect(loader).toContain("publicVideo");
  });
});

describe("annual rankings Watch wave", () => {
  it("opens the best wave and labels week, #X of N, and points", () => {
    const html = renderToStaticMarkup(
      createElement(FullRankingBoard, {
        locale: "en",
        slug: "tube",
        title: "Tube Rider of the Year",
        family: "title",
        rows: [
          {
            place: 1,
            athleteId: "ada",
            name: "Ada Lane",
            slug: "ada-lane",
            publicProfile: true,
            country: "BR",
            points: 1000,
            bestWave: { entryId: "wave-1", week: 1, weeklyPlace: 1, fieldSize: 12, points: 1000, modality: "tube" },
          },
        ],
        division: "OPEN_M",
        country: "",
        countries: ["BR"],
        viewerAthleteId: null,
      }),
    );
    expect(html).toContain("Watch wave");
    expect(html).toContain('href="/waves/wave-1"');
    expect(html).toContain("Week 1");
    expect(html).toContain("#1 of 12");
    expect(html).toContain("1,000 pts");
    expect(html).toContain('data-testid="ranking-watch-ada-lane"');
  });

  it("picks the best public wave in that modality and skips private video", () => {
    const waves = [
      wave({ entryId: "a2", athleteId: "ada", displayName: "Ada Lane", weeklyPlace: 2, points: 571 }),
      wave({ entryId: "a1", athleteId: "ada", displayName: "Ada Lane", weeklyPlace: 1, points: 1000 }),
      wave({ entryId: "minor", athleteId: "kid", displayName: "Kid", weeklyPlace: 1, publicVideo: false, publicProfile: false }),
    ];
    expect(bestWaveForAthlete(waves, "ada", { modality: "tube", category: "OPEN", sex: "M" })?.entryId).toBe("a1");
    expect(bestWaveForAthlete(waves, "kid", { modality: "tube", category: "OPEN", sex: "M" })).toBeNull();
    expect(readFileSync("app/rankings/[slug]/page.tsx", "utf8")).toContain("bestWaveForAthlete");
  });
});

describe("This week Proposal D", () => {
  const rows = [
    wave({ entryId: "t1", athleteId: "a", displayName: "Arthur Sena", weeklyPlace: 1, modality: "tube" }),
    wave({ entryId: "t2", athleteId: "b", displayName: "Caetano Ribas", weeklyPlace: 2, modality: "tube", points: 571 }),
    wave({ entryId: "t3", athleteId: "c", displayName: "Daniel Peixoto", weeklyPlace: 3, modality: "tube", points: 393 }),
    wave({ entryId: "t4", athleteId: "d", displayName: "Kenji Aoki", weeklyPlace: 4, modality: "tube", points: 321 }),
    wave({ entryId: "ae1", athleteId: "e", displayName: "Joao Vasques", weeklyPlace: 1, modality: "aerial" }),
  ];

  it("builds 17 modality columns and keeps every ranked surfer, not just the top 3", () => {
    expect(THIS_WEEK_MODALITIES.map((item) => item.label)).toEqual([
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
    const board = buildThisWeekBoard(rows, { divisionCategory: "OPEN", divisionSex: "M", week: 1 });
    expect(board.columns).toHaveLength(17);
    expect(board.columns[0]?.rows.map((row) => row.displayName)).toEqual([
      "Arthur Sena",
      "Caetano Ribas",
      "Daniel Peixoto",
      "Kenji Aoki",
    ]);
    expect(board.empty).toBe(false);
  });

  it("renders selectors, 17 columns, still thumbnails, and the empty state", () => {
    const filled = renderToStaticMarkup(
      createElement(ThisWeekSection, {
        locale: "en",
        board: buildThisWeekBoard(rows, { divisionCategory: "OPEN", divisionSex: "M", week: 1 }),
        division: "OPEN_M",
        home: "/",
        pageDivision: "OPEN_M",
      }),
    );
    expect(filled).toContain('data-testid="this-week"');
    expect(filled).toContain('data-testid="this-week-week"');
    expect(filled).toContain('data-testid="this-week-division"');
    expect(filled).toContain("Full weekly results");
    expect(filled).toContain('data-testid="this-week-col-tube"');
    expect(filled).toContain('data-testid="this-week-col-pool-tube"');
    expect(filled).toContain("Pool Tube");
    expect(filled).toContain("Kenji Aoki");
    expect(filled).toContain('data-testid="this-week-thumb"');
    expect(filled).toContain("overflow-y-auto");
    expect(filled).not.toMatch(/scaleX\(-1\)|hflip/);
    expect(filled).not.toMatch(/<video[^>]*\scontrols/);
    expect(filled).toContain("this-week-swipe");
    const player = readFileSync("components/desktop/ThisWeekSection.tsx", "utf8");
    expect(player).toContain('data-testid="this-week-player"');
    expect(player).toContain('data-testid="this-week-modal"');
    expect(player).toContain("h-[270px] w-[480px]");
    expect(player).toContain("Athlete profile");
    expect(player).toContain("Full wave page");
    expect(player).toContain("this-week-player-place");
    expect(player).toContain("controls");

    const empty = renderToStaticMarkup(
      createElement(ThisWeekSection, {
        locale: "en",
        board: emptyThisWeekBoard("OPEN_M"),
        division: "OPEN_M",
        home: "/",
        pageDivision: "OPEN_M",
      }),
    );
    expect(empty).toContain('data-testid="this-week-empty"');
    expect(empty).toContain("No published week yet");
    expect(empty).not.toContain("Arthur Sena");
  });

  it("sits under Sub-rankings on the Leaderboard and keeps the existing sections", () => {
    const html = renderToStaticMarkup(
      createElement(DesktopLeaderboard, {
        locale: "en",
        editions: new Map(),
        weekPoints: [],
        tags: [],
        signedIn: false,
        presenter: null,
      }),
    );
    const every = html.indexOf('data-testid="every-title"');
    const subs = html.indexOf('data-testid="leaderboard-subrankings"');
    const week = html.indexOf('data-testid="this-week"');
    expect(every).toBeGreaterThan(-1);
    expect(every).toBeGreaterThan(subs);
    expect(week).toBeGreaterThan(every);
    expect(html).toContain("Every title");
    expect(html).toContain("SUB-RANKINGS");
    expect(html).toContain('data-testid="every-title-prev"');
    expect(html).toContain('data-testid="every-title-next"');
    expect(html).toContain("←");
    expect(html).toContain("→");
  });
});

describe("Every title scroll arrows", () => {
  it("renders previous and next controls with a continuation cue", () => {
    const html = renderToStaticMarkup(
      createElement(EveryTitleStrip, { locale: "en", children: createElement("article", null, "Tube Rider of the Year") }),
    );
    expect(html).toContain('data-testid="every-title-prev"');
    expect(html).toContain('data-testid="every-title-next"');
    expect(html).toContain('data-testid="every-title-scroller"');
    expect(html).toContain("scroll-smooth");
    expect(html).toContain('data-testid="every-title-continue"');
    expect(html).toContain("Use the arrows or swipe to see all 17 titles.");
  });
});

describe("copy and privacy constraints", () => {
  it("does not use forbidden words or mirrored video on the new surfaces", () => {
    const files = [
      "lib/published-waves.ts",
      "components/athlete/AthleteRankedWaves.tsx",
      "components/desktop/ThisWeekSection.tsx",
      "components/desktop/EveryTitleStrip.tsx",
      "components/desktop/FullRankingBoard.tsx",
      "components/desktop/DesktopLeaderboard.tsx",
      "app/athlete/[slug]/page.tsx",
      "app/rankings/[slug]/page.tsx",
      "app/faq/page.tsx",
    ];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toMatch(/verificável|auditável|verifiable|auditable|can be checked/i);
      expect(source, file).not.toMatch(/scaleX\(\s*-1|hflip|vflip/);
    }
    expect(readFileSync("vercel.json", "utf8").length).toBeGreaterThan(0);
    expect(readFileSync("lib/receipt.ts", "utf8")).toContain("DEFAULT_VERDICT_QUORUM = 3");
  });
});
