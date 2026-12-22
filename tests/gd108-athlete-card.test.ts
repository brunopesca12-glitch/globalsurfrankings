import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  bestAnnualRanking,
  buildAthleteCardRows,
  cardName,
  type RankingCandidate,
} from "@/lib/athlete-card-lines";
import { allocateHandle, slugify } from "@/lib/slug";
import { isPublicHandle, isReservedHandle, RESERVED_HANDLES } from "@/lib/reserved-handles";

function ranking(partial: Partial<RankingCandidate> & Pick<RankingCandidate, "place" | "world" | "global">): RankingCandidate {
  return {
    field: 20,
    modality: partial.global ? "global" : "tube",
    scopeLabel: partial.world ? "World" : "Brazil",
    ...partial,
  };
}

describe("GD-108 reserved handles", () => {
  it("covers every site route named in the brief", () => {
    for (const handle of [
      "leaderboard",
      "league",
      "rules",
      "judge",
      "me",
      "athlete",
      "sponsors",
      "submit",
      "pt",
      "en",
      "api",
      "auth",
      "login",
      "logout",
      "signup",
      "register",
      "admin",
      "privacy",
      "terms",
      "verify",
      "log",
      "media",
      "constitution",
      "faq",
      "about",
      "settings",
      "account",
      "profile",
      "waves",
      "subrankings",
      "ranking",
      "rankings",
    ]) {
      expect(RESERVED_HANDLES.has(handle), handle).toBe(true);
      expect(isReservedHandle(handle)).toBe(true);
      expect(isPublicHandle(handle)).toBe(false);
    }
  });

  it("does not intercept existing routes: reserved handles are not public", () => {
    expect(isPublicHandle("caio-mendes")).toBe(true);
    expect(readFileSync("app/[handle]/route.ts", "utf8")).toContain("isPublicHandle");
    expect(readFileSync("app/[handle]/route.ts", "utf8")).toContain("missedPage");
    expect(readFileSync("app/[handle]/route.ts", "utf8")).toContain("/athlete/");
    expect(readFileSync("app/page.tsx", "utf8").length).toBeGreaterThan(0);
    expect(readFileSync("app/league/page.tsx", "utf8").length).toBeGreaterThan(0);
  });

  it("blocks reserved handles at creation and edit allocation", async () => {
    expect(slugify("Leaderboard")).toBe("leaderboard");
    const taken = new Set<string>();
    const handle = await allocateHandle("Leaderboard", async (value) => taken.has(value));
    expect(handle).not.toBe("leaderboard");
    expect(isReservedHandle(handle)).toBe(false);
    expect(readFileSync("app/actions/auth.ts", "utf8")).toContain("allocateHandle");
    expect(readFileSync("app/actions/profile.ts", "utf8")).toContain("allocateHandle");
    expect(readFileSync("app/actions/invite.ts", "utf8")).toContain("allocateHandle");
  });
});

describe("GD-108 card line rules", () => {
  it("uses the real name when filled and the handle otherwise", () => {
    expect(cardName("Caio Mendes", "caio-mendes")).toBe("Caio Mendes");
    expect(cardName("  ", "kai-rookie")).toBe("kai-rookie");
    expect(cardName(null, "kai-rookie")).toBe("kai-rookie");
  });

  it("picks the best annual ranking with World before country and Global Surfer of the Year before modality", () => {
    const best = bestAnnualRanking([
      ranking({ place: 2, world: false, global: true, scopeLabel: "Brazil" }),
      ranking({ place: 2, world: true, global: false, modality: "tube" }),
      ranking({ place: 2, world: true, global: true }),
      ranking({ place: 3, world: true, global: true }),
    ]);
    expect(best?.place).toBe(2);
    expect(best?.world).toBe(true);
    expect(best?.global).toBe(true);
  });

  it("emits at most 5 rows in priority order and never 0 or –", () => {
    const rows = buildAthleteCardRows({
      locale: "en",
      week: 4,
      rookie: false,
      judgingWave: false,
      titles: [
        { title: "Global Surfer of the Year", scopeLabel: "World · Open men" },
        { title: "Tube Rider of the Year", scopeLabel: "World · Open men" },
      ],
      rankings: [
        ranking({ place: 1, world: true, global: true }),
        ranking({ place: 4, world: true, global: false, modality: "aerial" }),
      ],
      globalWorld: { place: 1, field: 40 },
      weekly: { place: 2, modality: "tube", week: 3 },
      streak: { weeks: 3, since: 1 },
      seasonPoints: 88,
    });
    expect(rows.length).toBeLessThanOrEqual(5);
    expect(rows.map((row) => row.title)).toEqual([
      "Global Surfer of the Year",
      "Tube Rider of the Year",
      "Global Surfer of the Year · World",
      "Tube of the Week",
      "Weeks in a row",
    ]);
    expect(rows[2]?.lime).toBe(true);
    expect(rows.some((row) => row.number === "0" || row.number === "–" || row.subtitle.includes("–"))).toBe(false);
  });

  it("shows Global Surfer of the Year World with Top % only when it is not already the best ranking", () => {
    const rows = buildAthleteCardRows({
      locale: "en",
      week: 2,
      rookie: false,
      judgingWave: false,
      titles: [],
      rankings: [
        ranking({ place: 1, world: true, global: false, modality: "tube" }),
        ranking({ place: 5, world: true, global: true }),
      ],
      globalWorld: { place: 5, field: 50 },
      weekly: null,
      streak: null,
      seasonPoints: 12,
    });
    expect(rows[0]?.title).toBe("Tube · World");
    expect(rows[0]?.lime).toBe(true);
    expect(rows[1]?.title).toBe("Global Surfer of the Year · World");
    expect(rows[1]?.subtitle).toBe("Top 10%");
  });

  it("keeps a weekly finish only in the top 10 and a streak only from 2 weeks", () => {
    const outside = buildAthleteCardRows({
      locale: "en",
      week: 6,
      rookie: false,
      judgingWave: false,
      titles: [],
      rankings: [ranking({ place: 8, world: true, global: true })],
      globalWorld: { place: 8, field: 30 },
      weekly: { place: 11, modality: "tube", week: 5 },
      streak: { weeks: 1, since: 6 },
      seasonPoints: 0,
    });
    expect(outside.map((row) => row.title)).toEqual(["Global Surfer of the Year · World"]);

    const inside = buildAthleteCardRows({
      locale: "pt",
      week: 6,
      rookie: false,
      judgingWave: false,
      titles: [],
      rankings: [ranking({ place: 8, world: true, global: true, scopeLabel: "Mundo" })],
      globalWorld: { place: 8, field: 30 },
      weekly: { place: 3, modality: "tube", week: 5 },
      streak: { weeks: 2, since: 4 },
      seasonPoints: 10,
    });
    expect(inside.map((row) => row.number)).toEqual(["#8", "3º", "2", "10"]);
    expect(inside[1]?.subtitle).toBe("W5");
    expect(inside[2]?.subtitle).toContain("S4");
  });

  it("shows a single Rookie row before the first published result", () => {
    const rows = buildAthleteCardRows({
      locale: "en",
      week: 3,
      rookie: true,
      judgingWave: true,
      titles: [],
      rankings: [],
      globalWorld: null,
      weekly: null,
      streak: null,
      seasonPoints: 0,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      number: "W3",
      title: "Season One · Rookie",
      subtitle: "first wave in judging · result Monday",
      lime: true,
    });
    const waiting = buildAthleteCardRows({
      locale: "en",
      week: 3,
      rookie: true,
      judgingWave: false,
      titles: [],
      rankings: [],
      globalWorld: null,
      weekly: null,
      streak: null,
      seasonPoints: 0,
    });
    expect(waiting[0]?.subtitle).toBe("enter a first wave · result Monday");
    expect(waiting[0]?.subtitle).not.toMatch(/0|–/);
  });
});

describe("GD-108 page and card routes", () => {
  it("keeps the page, PNG route, and short redirect wired", () => {
    const page = readFileSync("app/athlete/[slug]/page.tsx", "utf8");
    const png = readFileSync("app/athlete/[slug]/card.png/route.tsx", "utf8");
    const short = readFileSync("app/[handle]/route.ts", "utf8");
    expect(page).toContain("getAthleteCard");
    expect(page).toContain('athleteCardPngPath(slug, "og"');
    expect(png).toContain("ImageResponse");
    expect(png).toContain('filename="gsr-${slug}-w${card.week}.png"');
    expect(png).toContain("athlete-card");
    expect(short).toContain("/athlete/");
    expect(readFileSync("components/athlete/AthleteCard.tsx", "utf8")).not.toContain("display: grid");
    expect(readFileSync("components/athlete/AthleteCard.tsx", "utf8")).not.toMatch(/display:\s*[\"']grid/);
    expect(readFileSync("app/api/cron/monday-verdict/route.ts", "utf8")).toContain('revalidateTag("athlete-card")');
  });
});
