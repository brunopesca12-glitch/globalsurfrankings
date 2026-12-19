import type { RankingRow } from "@/lib/data";
import { deriveLeaderboard, normalizeHashtag } from "@/lib/leaderboard";
import { sortRanking } from "@/lib/ranking-columns";
import { isPublicSubrankingTag } from "@/lib/reserved-subranking-tags";

export type AthleteCardSubranking = {
  rank: number;
  title: string;
  slug: string;
  field: number;
};

/** Display name for a stored hashtag: the tag itself, without a leading #. */
export function subrankingTitle(raw: string, slug: string): string {
  const title = raw.replace(/^#+/, "").trim();
  return title || slug;
}

/**
 * Active hashtag sub-rankings where the athlete is ranked.
 * Same rule as the rest of the app: the tag filters the world board and places
 * are renumbered with deriveLeaderboard. Unranked tags are left out.
 * Fields under 10 athletes stay off the card.
 */
export function athleteCardSubrankings(input: {
  athleteId: string;
  tags: readonly string[];
  world: readonly RankingRow[];
}): AthleteCardSubranking[] {
  const world = sortRanking(input.world).map((row, index) => ({
    athleteId: row.athleteId,
    place: index + 1,
    hashtags: row.hashtags,
  }));
  const seen = new Set<string>();
  const out: AthleteCardSubranking[] = [];
  for (const raw of input.tags) {
    const slug = normalizeHashtag(raw);
    if (!slug || seen.has(slug) || !isPublicSubrankingTag(slug)) continue;
    seen.add(slug);
    const board = deriveLeaderboard(world, slug);
    const mine = board.find((row) => row.athleteId === input.athleteId);
    if (!mine || mine.derivedPlace < 1) continue;
    if (board.length < 10) continue;
    out.push({
      rank: mine.derivedPlace,
      title: subrankingTitle(raw, slug),
      slug,
      field: board.length,
    });
  }
  return out;
}

export function subrankingRankLabel(rank: number, field?: number): string | null {
  if (!Number.isInteger(rank) || rank < 1) return null;
  if (field != null && field > 50) return `#${rank} of ${field}`;
  return `#${rank}`;
}

/** Card line: `#1 NAME` for 10–50 athletes, `#1 of N NAME` above 50. */
export function subrankingCardLine(item: { rank: number; title: string; field: number }): string | null {
  if (item.field < 10) return null;
  const rank = subrankingRankLabel(item.rank, item.field);
  if (!rank) return null;
  return `${rank} ${item.title}`;
}
