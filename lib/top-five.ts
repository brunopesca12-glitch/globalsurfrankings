import type { RankingRow } from "@/lib/data";
import { formatPoints } from "@/lib/format";
import { compareSeasonRows } from "@/lib/season-rank";

export type FiveRow = {
  place: number;
  name: string | null;
  slug: string | null;
  publicProfile: boolean;
  points: string | null;
};

export function fiveRows(rows: Iterable<RankingRow> | undefined): FiveRow[] {
  const sorted = [...(rows ?? [])].sort(compareSeasonRows);
  return Array.from({ length: 5 }, (_, index) => {
    const row = sorted[index];
    if (!row) return { place: index + 1, name: null, slug: null, publicProfile: false, points: null };
    return {
      place: index + 1,
      name: row.displayName,
      slug: row.slug,
      publicProfile: row.publicProfile,
      points: formatPoints(row.points),
    };
  });
}
