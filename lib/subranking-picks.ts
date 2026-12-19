/**
 * Subrankings page (Kai 09/12 13:15): pure helpers shared by the page, the server action and the tests.
 * Matching ignores case and accents (NFD, diacritics stripped).
 */

import { isReservedSubrankingTag } from "@/lib/reserved-subranking-tags";

export const SUBRANKING_PICKS_STORAGE_KEY = "gsr.subranking-picks.v1";
/** Sanity bound on one stored tag, not a limit on how many picks a user can have. */
const MAX_TAG_LENGTH = 80;

export function foldSubRankingName(value: string): string {
  return value
    .trim()
    .replace(/^#+/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function subRankingMatches(tag: string, query: string): boolean {
  const q = foldSubRankingName(query);
  if (!q) return true;
  return foldSubRankingName(tag).includes(q);
}

/** Existing sub-rankings that match the query and are not picked yet. Prefix matches come first. */
export function suggestSubRankings(all: readonly string[], query: string, picked: readonly string[]): string[] {
  const taken = new Set(picked.map(foldSubRankingName));
  const q = foldSubRankingName(query);
  const matches = all.filter((tag) => !taken.has(foldSubRankingName(tag)) && subRankingMatches(tag, query));
  if (!q) return matches;
  return [...matches].sort((a, b) => {
    const pa = foldSubRankingName(a).startsWith(q) ? 0 : 1;
    const pb = foldSubRankingName(b).startsWith(q) ? 0 : 1;
    return pa - pb;
  });
}

/** Canonical spelling of an existing tag, or null when no sub-ranking has that name. */
export function canonicalSubRanking(all: readonly string[], raw: string): string | null {
  const key = foldSubRankingName(raw);
  if (!key) return null;
  return all.find((tag) => foldSubRankingName(tag) === key) ?? null;
}

/** Clean a stored or submitted list: strings only, existing tags only, no duplicates, order kept. */
export function cleanPicks(all: readonly string[], input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of input) {
    if (typeof item !== "string" || item.length > MAX_TAG_LENGTH) continue;
    const tag = canonicalSubRanking(all, item);
    if (!tag) continue;
    const key = foldSubRankingName(tag);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
  }
  return out;
}

/** Account picks first, then visitor picks not already there, each new one on the right. */
export function mergePicks(all: readonly string[], account: unknown, visitor: unknown): string[] {
  return cleanPicks(all, [...(Array.isArray(account) ? account : []), ...(Array.isArray(visitor) ? visitor : [])]);
}

export function parseStoredPicks(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw) as unknown;
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

/** How many popular sub-rankings the empty page offers. Only a display bound; picks stay unlimited. */
export const POPULAR_SUBRANKINGS_SHOWN = 12;

/** Most carried first, then by name. Tags nobody carries are left out. */
export function popularSubRankings(
  counts: readonly { tag: string; participants: number }[],
  limit = POPULAR_SUBRANKINGS_SHOWN,
): { tag: string; participants: number }[] {
  return counts
    .filter((item) => item.participants > 0 && !isReservedSubrankingTag(item.tag))
    .slice()
    .sort((a, b) => b.participants - a.participants || a.tag.localeCompare(b.tag))
    .slice(0, limit);
}

/** Bruno 09/12 16:03: popular sub-rankings show only when the user takes part in none and picked none. */
export function showPopularSubRankings(ownTags: readonly string[], picks: readonly string[]): boolean {
  return ownTags.length === 0 && picks.length === 0;
}
