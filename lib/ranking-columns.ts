import type { RankingRow } from "@/lib/data";
import { modalityWeight } from "@/lib/catalogue";
import { normalizeHashtag } from "@/lib/leaderboard";
import { compareSeasonRows, sharedSeasonPlaces } from "@/lib/season-rank";

/** Board key of the consolidated Season World Ranking (all modalities of one division). */
export const WORLD_BOARD = "world";

export function sortRanking(rows: Iterable<RankingRow> | undefined): RankingRow[] {
  return [...(rows ?? [])].sort(compareSeasonRows);
}

function editionModality(key: string): string {
  return key.split(":")[0] ?? "";
}

/**
 * Global Surfer of the Year for one division: every modality's season points,
 * each multiplied by that modality's weight (×1, ×1.25 or ×0.75).
 */
export function worldRanking(
  editions: Map<string, Map<string, RankingRow>>,
  category: string,
  sex: string,
): RankingRow[] {
  const suffix = `:${category}:${sex}`;
  const totals = new Map<string, RankingRow>();
  for (const [key, bucket] of editions) {
    if (!key.endsWith(suffix)) continue;
    const weight = modalityWeight(editionModality(key));
    for (const row of bucket.values()) {
      const weighted = Math.round(row.points * weight * 100) / 100;
      const seen = totals.get(row.athleteId);
      totals.set(
        row.athleteId,
        seen
          ? {
              ...seen,
              points: Math.round((seen.points + weighted) * 100) / 100,
              results: seen.results + row.results,
              weeklyWins: (seen.weeklyWins ?? 0) + (row.weeklyWins ?? 0),
              bestResultant: betterResultant(seen.bestResultant, row.bestResultant),
              activeWeeks: (seen.activeWeeks ?? 0) + (row.activeWeeks ?? 0),
            }
          : { ...row, points: weighted, clipEntryId: null },
      );
    }
  }
  return sortRanking(totals.values());
}

function betterResultant(left: number | null | undefined, right: number | null | undefined): number | null {
  const values = [left, right].filter((value): value is number => value != null && value > 0);
  if (values.length === 0) return null;
  return Math.min(...values);
}

/** Keep only athletes carrying the hashtag; places are renumbered by sortRanking order. */
export function filterByHashtag(rows: readonly RankingRow[], raw: string): RankingRow[] {
  const tag = normalizeHashtag(raw);
  if (!tag) return [...rows];
  return rows.filter((row) => row.hashtags.some((item) => normalizeHashtag(item) === tag));
}

export type ColumnRow = { place: number; athleteId: string; name: string; slug: string; publicProfile: boolean; points: number; me: boolean };

function toColumnRow(row: RankingRow, place: number, viewer: string | null): ColumnRow {
  return {
    place,
    athleteId: row.athleteId,
    name: row.displayName,
    slug: row.slug,
    publicProfile: row.publicProfile,
    points: row.points,
    me: viewer !== null && row.athleteId === viewer,
  };
}

/**
 * Top ten of one column (08/12 22:49). When the signed-in athlete is below the top ten, their own
 * line follows with the real place (Kai on 22:50: "… 37 NAME").
 */
export function topTen(
  rows: readonly RankingRow[],
  viewer: string | null,
  size = 10,
): { top: ColumnRow[]; mine: ColumnRow | null } {
  const places = sharedSeasonPlaces(rows);
  const top = rows.slice(0, size).map((row, index) => toColumnRow(row, places[index] ?? index + 1, viewer));
  if (!viewer || top.some((row) => row.me)) return { top, mine: null };
  const index = rows.findIndex((row) => row.athleteId === viewer);
  return { top, mine: index >= 0 ? toColumnRow(rows[index]!, places[index] ?? index + 1, viewer) : null };
}

/** One long ranking poured into `count` columns in sequence (22:50): 1–N, then the next run. */
export function sequenceColumns<T>(rows: readonly T[], count = 3): T[][] {
  const per = Math.max(1, Math.ceil(rows.length / count));
  return Array.from({ length: count }, (_, index) => rows.slice(index * per, (index + 1) * per)).filter(
    (column, index) => index === 0 || column.length > 0,
  );
}
