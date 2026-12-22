import type { RankingRow } from "@/lib/data";
import { globalTable, type GlobalRow } from "@/lib/desktop-leaderboard";
import { filterByHashtag, sortRanking, worldRanking } from "@/lib/ranking-columns";
import type { ResolvedRankingSlug } from "@/lib/ranking-slug";
import type { RankingBestWave } from "@/lib/published-waves";

export const HOME_GLOBAL_SLICE = 10;
export const FULL_RANKING_PAGE_SIZE = 50;

export type FullRankingCell = { slug: string; points: number; strongest: boolean; weight?: number; weighted?: number };

export type FullRankingRow = {
  place: number;
  athleteId: string;
  name: string;
  slug: string;
  publicProfile: boolean;
  country: string | null;
  points: number;
  cells?: FullRankingCell[];
  bestWave?: RankingBestWave | null;
};

export function filterEditionsByCountry(
  editions: Map<string, Map<string, RankingRow>>,
  country: string,
): Map<string, Map<string, RankingRow>> {
  if (!country) return editions;
  const next = new Map<string, Map<string, RankingRow>>();
  for (const [key, bucket] of editions) {
    const filtered = new Map<string, RankingRow>();
    for (const [id, row] of bucket) {
      if ((row.country ?? "").toUpperCase() === country) filtered.set(id, row);
    }
    next.set(key, filtered);
  }
  return next;
}

export function filterRowsByCountry<T extends { country?: string | null }>(rows: readonly T[], country: string): T[] {
  if (!country) return [...rows];
  return rows.filter((row) => (row.country ?? "").toUpperCase() === country);
}

export function matchesAthleteQuery(row: { name: string; slug: string }, raw: string): boolean {
  const needle = raw.trim().toLowerCase().replace(/^@/, "");
  if (!needle) return true;
  return row.name.toLowerCase().includes(needle) || row.slug.toLowerCase().includes(needle);
}

export function filterRankingSearch<T extends { name: string; slug: string }>(rows: readonly T[], query: string): T[] {
  return rows.filter((row) => matchesAthleteQuery(row, query));
}

export function visibleRankingCount(total: number, shown: number, pageSize = FULL_RANKING_PAGE_SIZE): number {
  return Math.min(total, Math.max(pageSize, shown));
}

export function shownCountForPlace(place: number, pageSize = FULL_RANKING_PAGE_SIZE): number {
  if (place <= pageSize) return pageSize;
  return Math.ceil(place / pageSize) * pageSize;
}

function withPlaces<T extends { athleteId: string }>(rows: readonly T[]): (T & { place: number })[] {
  return rows.map((row, index) => ({ ...row, place: index + 1 }));
}

export function globalRankingRows(
  editions: Map<string, Map<string, RankingRow>>,
  category: string,
  sex: string,
): FullRankingRow[] {
  return withPlaces(globalTable(editions, category, sex)).map((row: GlobalRow & { place: number }) => ({
    place: row.place,
    athleteId: row.athleteId,
    name: row.name,
    slug: row.slug,
    publicProfile: row.publicProfile,
    country: row.country,
    points: row.total,
    cells: row.cells,
  }));
}

export function titleRankingRows(
  editions: Map<string, Map<string, RankingRow>>,
  modality: string,
  category: string,
  sex: string,
): FullRankingRow[] {
  return withPlaces(sortRanking(editions.get(`${modality}:${category}:${sex}`)?.values())).map((row) => ({
    place: row.place,
    athleteId: row.athleteId,
    name: row.displayName,
    slug: row.slug,
    publicProfile: row.publicProfile,
    country: row.country ?? null,
    points: row.points,
  }));
}

export function subRankingRows(
  editions: Map<string, Map<string, RankingRow>>,
  tag: string,
  category: string,
  sex: string,
): FullRankingRow[] {
  const world = filterByHashtag(worldRanking(editions, category, sex), tag);
  return withPlaces(world).map((row) => ({
    place: row.place,
    athleteId: row.athleteId,
    name: row.displayName,
    slug: row.slug,
    publicProfile: row.publicProfile,
    country: row.country ?? null,
    points: row.points,
  }));
}

export function rowsForResolvedSlug(
  resolved: ResolvedRankingSlug,
  editions: Map<string, Map<string, RankingRow>>,
  category: string,
  sex: string,
): FullRankingRow[] {
  if (resolved.kind === "global") return globalRankingRows(editions, category, sex);
  if (resolved.kind === "title") return titleRankingRows(editions, resolved.modality, category, sex);
  return subRankingRows(editions, resolved.tag, category, sex);
}
