import type { RankingRow } from "@/lib/data";
import { getSeasonRankings, pointsForAthlete } from "@/lib/data";
import {
  annualTitleName,
  bestAnnualRanking,
  buildAthleteCardRows,
  cardName,
  globalLabel,
  footerRight,
  identitySubtitle,
  modalityName,
  weekLabel,
  worldLabel,
  type AthleteCardRow,
  type CardLocale,
  type RankingCandidate,
  type TitleWin,
  type WeeklyFinish,
} from "@/lib/athlete-card-lines";
import { categoryFor, divisionLabel, parseDateOnly } from "@/lib/category";
import { SEASON_SLUGS } from "@/lib/catalogue";
import { countryName } from "@/lib/countries";
import { prisma } from "@/lib/db";
import { GLOBAL_THEME, globalTable } from "@/lib/desktop-leaderboard";
import { judgingWeek } from "@/lib/iso-week";
import { athleteAccess } from "@/lib/minor-privacy";
import { seasonWeekNumber } from "@/lib/nomenclature";
import { athleteCardSubrankings, type AthleteCardSubranking } from "@/lib/athlete-card-subrankings";
import { sortRanking, worldRanking } from "@/lib/ranking-columns";
import { isPublicHandle } from "@/lib/reserved-handles";
import { PRESEASON, SEASON_ONE, utcCalendarDay } from "@/lib/seasons";
import { showPreseasonRanking } from "@/lib/staging-ranking-view";
import { appNow } from "@/lib/qa-clock";

export type { AthleteCardRow };
export type { AthleteCardSubranking };

/** Bump when the rendered card layout or data shape changes so deploys miss stale PNGs. */
export const ATHLETE_CARD_CACHE_VERSION = "v2";

/**
 * Next.js data-cache key for `/athlete/[slug]/card.png`.
 * The deploy SHA busts stale cards after a code change; Monday cron still
 * invalidates via the `athlete-card` tag.
 */
export function athleteCardCacheKey(slug: string, locale: CardLocale): string[] {
  return [
    "athlete-card",
    slug,
    locale,
    ATHLETE_CARD_CACHE_VERSION,
    process.env.VERCEL_GIT_COMMIT_SHA ?? "local",
  ];
}

export type AthleteCardData = {
  handle: string;
  name: string;
  subtitle: string;
  week: number;
  weekLabel: string;
  rows: AthleteCardRow[];
  subrankings: AthleteCardSubranking[];
  rookie: boolean;
  footerLeft: string;
  footerRight: string;
  locale: CardLocale;
};

/** The unified athlete page (Bruno 09/12 10:25): one public address per athlete, from the slug. */
export function athletePagePath(slug: string): string {
  return `/athlete/${encodeURIComponent(slug)}`;
}

export function athleteCardPngPath(handle: string, format: "post" | "story" | "og", locale: CardLocale = "en"): string {
  const lang = locale === "pt" ? "&lang=pt" : "";
  return `/athlete/${encodeURIComponent(handle)}/card.png?format=${format}${lang}`;
}

/**
 * "Strongest" (Kai's proposal on 10:25, name to be approved by Bruno): the modality where the athlete
 * has the most season points. Null without points. Ties go to the first modality in catalogue order.
 */
export function strongestModality(
  editions: Map<string, Map<string, RankingRow>>,
  athleteId: string,
  order: readonly string[],
): string | null {
  const byTheme = new Map<string, number>();
  for (const [key, bucket] of editions) {
    const row = bucket.get(athleteId);
    if (!row || row.points <= 0) continue;
    const theme = key.split(":")[0]!;
    byTheme.set(theme, (byTheme.get(theme) ?? 0) + row.points);
  }
  let best: string | null = null;
  for (const slug of order) {
    const points = byTheme.get(slug) ?? 0;
    if (points > 0 && (best === null || points > (byTheme.get(best) ?? 0))) best = slug;
  }
  return best;
}

type VisitorEntry = { id: string; status: string; isoYear: number; isoWeek: number; placement: { place: number } | null };

/**
 * What a visitor sees of the waves (Bruno 09/12 10:26, confirmed): placed waves with their video;
 * an unjudged wave only as "entered · result Monday", counted by week, with no modality and no video,
 * so a judge cannot tie a clip to the surfer before Monday.
 */
export function visitorWaves<T extends VisitorEntry>(entries: readonly T[]): {
  placed: T[];
  entered: { isoYear: number; isoWeek: number; count: number }[];
} {
  const placed = entries.filter((entry) => entry.status === "PLACED" && entry.placement);
  const weeks = new Map<string, { isoYear: number; isoWeek: number; count: number }>();
  for (const entry of entries) {
    if (entry.status !== "SUBMITTED" || entry.placement) continue;
    const key = `${entry.isoYear}-${entry.isoWeek}`;
    const week = weeks.get(key) ?? { isoYear: entry.isoYear, isoWeek: entry.isoWeek, count: 0 };
    week.count += 1;
    weeks.set(key, week);
  }
  return { placed, entered: [...weeks.values()].sort((a, b) => b.isoYear - a.isoYear || b.isoWeek - a.isoWeek) };
}

function cardSeason(now: Date) {
  if (showPreseasonRanking()) return PRESEASON;
  const day = utcCalendarDay(now);
  if (day >= PRESEASON.startsOn && day <= PRESEASON.endsOn) return PRESEASON;
  return SEASON_ONE;
}

function currentSeasonWeek(now: Date): number {
  const season = cardSeason(now);
  const week = judgingWeek(now);
  return Math.max(1, seasonWeekNumber(week.isoYear, week.isoWeek, season.startsOn));
}

function seasonHasEnded(now: Date): boolean {
  return utcCalendarDay(now) > SEASON_ONE.endsOn;
}

function placeOf(rows: readonly RankingRow[], athleteId: string): { place: number; field: number } | null {
  const index = rows.findIndex((row) => row.athleteId === athleteId);
  if (index < 0) return null;
  return { place: index + 1, field: rows.length };
}

function countryBoard(rows: readonly RankingRow[], countryById: Map<string, string>, country: string): RankingRow[] {
  if (!country) return [];
  return rows.filter((row) => (countryById.get(row.athleteId) ?? "") === country);
}

function consecutiveStreak(weeks: number[]): { weeks: number; since: number } | null {
  const unique = [...new Set(weeks.filter((week) => week >= 1))].sort((a, b) => a - b);
  if (unique.length < 2) return null;
  const end = unique[unique.length - 1]!;
  let start = end;
  for (let i = unique.length - 2; i >= 0; i -= 1) {
    if (unique[i] === start - 1) start = unique[i]!;
    else break;
  }
  const length = end - start + 1;
  if (length < 2) return null;
  return { weeks: length, since: start };
}

export async function getAthleteCard(
  handle: string,
  locale: CardLocale = "en",
  options?: { allowPrivate?: boolean },
): Promise<AthleteCardData | null> {
  if (!isPublicHandle(handle)) return null;
  const athlete = await prisma.athlete.findUnique({
    where: { slug: handle },
    include: {
      user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
      entries: {
        where: { voidedAt: null, theme: { slug: { in: [...SEASON_SLUGS] } } },
        select: {
          status: true,
          isoYear: true,
          isoWeek: true,
          weeklyPlace: true,
          category: true,
          sex: true,
          theme: { select: { slug: true } },
          placement: { select: { place: true } },
        },
      },
    },
  });
  if (!athlete) return null;
  const access = athleteAccess({
    birthDate: athlete.birthDate,
    accountStatus: athlete.user.accountStatus,
    signedUpMinor: athlete.user.signedUpMinor,
    publicOptIn: athlete.user.publicOptIn,
  });
  if (!access.publicProfile && !options?.allowPrivate) return null;

  const now = appNow();
  const week = currentSeasonWeek(now);
  const season = cardSeason(now);
  const asOf = parseDateOnly(SEASON_ONE.ageAsOf)!;
  const category = categoryFor(athlete.birthDate, asOf);
  const editions = await getSeasonRankings().catch(() => new Map<string, Map<string, RankingRow>>());
  const peers = await prisma.athlete.findMany({
    select: { id: true, country: true },
  });
  const countryById = new Map(peers.map((row) => [row.id, row.country]));
  const country = access.publicProfile ? athlete.country : "";
  const countryLabel = country ? countryName(country, locale) : "";
  const division = divisionLabel(category, athlete.sex, locale);

  const rankings: RankingCandidate[] = [];
  const globalWorldRows = globalTable(editions, category, athlete.sex).map((row) => ({
    athleteId: row.athleteId,
    displayName: row.name,
    slug: row.slug,
    verification: "VERIFIED" as const,
    verifiedAt: null,
    city: null,
    hashtags: [],
    points: row.total,
    results: 0,
    publicProfile: row.publicProfile,
    clipEntryId: null,
  }));
  const globalWorldPlace = placeOf(globalWorldRows, athlete.id);
  if (globalWorldPlace) {
    rankings.push({
      ...globalWorldPlace,
      world: true,
      global: true,
      modality: GLOBAL_THEME,
      scopeLabel: worldLabel(locale),
    });
  }
  const globalCountryRows = countryBoard(globalWorldRows, countryById, country);
  const globalCountryPlace = placeOf(globalCountryRows, athlete.id);
  if (globalCountryPlace && countryLabel) {
    rankings.push({
      ...globalCountryPlace,
      world: false,
      global: true,
      modality: GLOBAL_THEME,
      scopeLabel: countryLabel,
    });
  }

  for (const slug of SEASON_SLUGS) {
    const worldRows = sortRanking(editions.get(`${slug}:${category}:${athlete.sex}`)?.values());
    const worldPlace = placeOf(worldRows, athlete.id);
    if (worldPlace) {
      rankings.push({
        ...worldPlace,
        world: true,
        global: false,
        modality: slug,
        scopeLabel: worldLabel(locale),
      });
    }
    const countryRows = countryBoard(worldRows, countryById, country);
    const countryPlace = placeOf(countryRows, athlete.id);
    if (countryPlace && countryLabel) {
      rankings.push({
        ...countryPlace,
        world: false,
        global: false,
        modality: slug,
        scopeLabel: countryLabel,
      });
    }
  }

  const titles: TitleWin[] = [];
  if (seasonHasEnded(now)) {
    const bestGlobal = rankings.find((row) => row.global && row.world && row.place === 1);
    if (bestGlobal) {
      titles.push({
        title: annualTitleName(null, locale),
        scopeLabel: `${worldLabel(locale)} · ${division}`,
      });
    }
    for (const slug of SEASON_SLUGS) {
      const won = rankings.find((row) => !row.global && row.world && row.modality === slug && row.place === 1);
      if (won) {
        titles.push({
          title: annualTitleName(slug, locale),
          scopeLabel: `${worldLabel(locale)} · ${division}`,
        });
      }
    }
  }

  const placed = athlete.entries.filter((entry) => entry.status === "PLACED" && entry.placement);
  const rookie = placed.length === 0;
  const judgingWave = athlete.entries.some((entry) => entry.status === "SUBMITTED" && !entry.placement);

  let weekly: WeeklyFinish | null = null;
  for (const entry of placed) {
    const finish = entry.weeklyPlace ?? entry.placement?.place ?? null;
    if (finish == null || finish < 1 || finish > 10) continue;
    const entryWeek = Math.max(1, seasonWeekNumber(entry.isoYear, entry.isoWeek, season.startsOn));
    if (!weekly || finish < weekly.place || (finish === weekly.place && entryWeek > weekly.week)) {
      weekly = { place: finish, modality: entry.theme.slug, week: entryWeek };
    }
  }

  const enteredWeeks = athlete.entries
    .filter((entry) => entry.status === "SUBMITTED" || entry.status === "PLACED")
    .map((entry) => seasonWeekNumber(entry.isoYear, entry.isoWeek, season.startsOn));
  const streak = consecutiveStreak(enteredWeeks);
  const seasonPoints = pointsForAthlete(editions, athlete.id);

  const rows = buildAthleteCardRows({
    locale,
    week,
    rookie,
    judgingWave,
    titles,
    rankings,
    globalWorld: globalWorldPlace,
    weekly,
    streak,
    seasonPoints,
  });

  const world = worldRanking(editions, category, athlete.sex);
  const subrankings = athleteCardSubrankings({
    athleteId: athlete.id,
    tags: athlete.hashtags,
    world,
  });

  return {
    handle: athlete.slug,
    name: cardName(athlete.displayName, athlete.slug),
    subtitle: identitySubtitle({
      country: countryLabel || null,
      division: division || null,
    }),
    week,
    weekLabel: weekLabel(week, locale),
    rows,
    subrankings,
    rookie,
    footerLeft: `gsr.surf/${athlete.slug}`,
    footerRight: footerRight(locale),
    locale,
  };
}

export { bestAnnualRanking, globalLabel, modalityName };
