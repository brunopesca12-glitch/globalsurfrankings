import type { RankingRow } from "@/lib/data";
import { modalityWeight } from "@/lib/catalogue";
import { judgingWeek } from "@/lib/iso-week";
import { NOMENCLATURE, OVERALL_YEAR_TITLE, seasonWeekNumber } from "@/lib/nomenclature";
import { sortRanking, worldRanking } from "@/lib/ranking-columns";
import { sharedSeasonPlaces } from "@/lib/season-rank";
import { mondayCount, SEASON_ONE } from "@/lib/seasons";

export const GLOBAL_THEME = "global";

export type WeekPoint = {
  athleteId: string;
  modality: string;
  week: number;
  points: number;
};

export type GlobalCell = { slug: string; points: number; weighted: number; weight: number; strongest: boolean };

export type GlobalRow = {
  athleteId: string;
  name: string;
  slug: string;
  publicProfile: boolean;
  country: string | null;
  cells: GlobalCell[];
  total: number;
  strongest: string | null;
  place: number;
};

export function seasonBoardWeekCount(startsOn = SEASON_ONE.startsOn, endsOn = SEASON_ONE.endsOn): number {
  const end = judgingWeek(new Date(`${endsOn}T23:59:59.999Z`));
  return seasonWeekNumber(end.isoYear, end.isoWeek, startsOn);
}

/** Competition week inside the season, or null before it opens and after it closes. */
export function weekInProgress(now: Date, startsOn = SEASON_ONE.startsOn, endsOn = SEASON_ONE.endsOn): number | null {
  const day = now.toISOString().slice(0, 10);
  if (day < startsOn || day > endsOn) return null;
  const week = judgingWeek(now);
  const n = seasonWeekNumber(week.isoYear, week.isoWeek, startsOn);
  const last = seasonBoardWeekCount(startsOn, endsOn);
  if (n < 1 || n > last) return null;
  return n;
}

export function seasonMondayCount(startsOn = SEASON_ONE.startsOn, endsOn = SEASON_ONE.endsOn): number {
  return mondayCount(startsOn, endsOn);
}

export function globalTable(
  editions: Map<string, Map<string, RankingRow>>,
  category: string,
  sex: string,
): GlobalRow[] {
  const world = worldRanking(editions, category, sex);
  const places = sharedSeasonPlaces(world);
  return world.map((athlete, index) => {
    const cells = NOMENCLATURE.map((modality) => {
      const points = editions.get(`${modality.slug}:${category}:${sex}`)?.get(athlete.athleteId)?.points ?? 0;
      const weight = modalityWeight(modality.slug);
      return { slug: modality.slug, points, weighted: Math.round(points * weight * 100) / 100, weight, strongest: false };
    });
    const best = cells.reduce((top, cell) => (cell.weighted > top ? cell.weighted : top), 0);
    const strongest = best > 0 ? (cells.find((cell) => cell.weighted === best)?.slug ?? null) : null;
    return {
      athleteId: athlete.athleteId,
      name: athlete.displayName,
      slug: athlete.slug,
      publicProfile: athlete.publicProfile,
      country: athlete.country ?? null,
      cells: cells.map((cell) => ({ ...cell, strongest: cell.slug === strongest })),
      total: athlete.points,
      strongest,
      place: places[index] ?? index + 1,
    };
  });
}

export type ModalityWeekRow = {
  athleteId: string;
  name: string;
  slug: string;
  publicProfile: boolean;
  country: string | null;
  weeks: number[];
  total: number;
  topTen: boolean;
  place: number;
};

export function modalityWeekTable(
  editions: Map<string, Map<string, RankingRow>>,
  modality: string,
  category: string,
  sex: string,
  weekPoints: readonly WeekPoint[],
  weekCount: number,
): ModalityWeekRow[] {
  const season = sortRanking(editions.get(`${modality}:${category}:${sex}`)?.values());
  const byAthlete = new Map<string, number[]>();
  for (const point of weekPoints) {
    if (point.modality !== modality || point.week < 1 || point.week > weekCount) continue;
    const row = byAthlete.get(point.athleteId) ?? Array.from({ length: weekCount }, () => 0);
    row[point.week - 1] = Math.round((row[point.week - 1]! + point.points) * 100) / 100;
    byAthlete.set(point.athleteId, row);
  }
  const places = sharedSeasonPlaces(season);
  return season.map((athlete, index) => {
    const weeks = byAthlete.get(athlete.athleteId) ?? Array.from({ length: weekCount }, () => 0);
    const place = places[index] ?? index + 1;
    return {
      athleteId: athlete.athleteId,
      name: athlete.displayName,
      slug: athlete.slug,
      publicProfile: athlete.publicProfile,
      country: athlete.country ?? null,
      weeks,
      total: athlete.points,
      topTen: place <= 10,
      place,
    };
  });
}

export function topFive(
  editions: Map<string, Map<string, RankingRow>>,
  modality: string,
  category: string,
  sex: string,
): RankingRow[] {
  return sortRanking(editions.get(`${modality}:${category}:${sex}`)?.values()).slice(0, 5);
}

export function isGlobalTheme(theme: string | undefined): boolean {
  return !theme || theme === GLOBAL_THEME || theme === "world";
}

export function readModalityTheme(theme: string | undefined): string | null {
  if (isGlobalTheme(theme)) return null;
  return NOMENCLATURE.some((row) => row.slug === theme) ? theme! : null;
}

export const LEADERBOARD_TITLE = OVERALL_YEAR_TITLE;
