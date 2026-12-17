import { weekKey } from "@/lib/iso-week";

export type WorldRow = {
  athleteId: string;
  place: number;
  hashtags: readonly string[];
};

export type DerivedRow = {
  athleteId: string;
  worldPlace: number;
  derivedPlace: number;
};

export function normalizeHashtag(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^#/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "");
}

/**
 * Profile hashtags. A space, a comma, or a # separates tags, so "#poolride #ubatuba"
 * is poolride and ubatuba. Comma-separated input stays the same.
 */
export function parseHashtagField(raw: string): string[] {
  const tags: string[] = [];
  for (const part of raw.split(/[#,\s]+/)) {
    const tag = normalizeHashtag(part);
    if (!tag || tags.includes(tag)) continue;
    tags.push(tag);
  }
  return tags;
}

/** One modality, one division. Monday inserts onto this contest and no other. */
export function modalityContestKey(modalityKey: string, category: string, sex: string): string {
  return `${modalityKey}:${category}:${sex}`;
}

export function groupByModalityContest<T extends { modalityKey: string; category: string; sex: string }>(
  waves: readonly T[],
): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const wave of waves) {
    const key = modalityContestKey(wave.modalityKey, wave.category, wave.sex);
    const list = groups.get(key) ?? [];
    list.push(wave);
    groups.set(key, list);
  }
  return groups;
}

/** A week's leaderboard for one modality. Waves from another modality stay on their own board. */
export function weeklyContestKey(modalityKey: string, isoYear: number, isoWeek: number): string {
  return `${modalityKey}:${weekKey(isoYear, isoWeek)}`;
}

export function groupWeeklyLeaderboard<T extends { modalityKey: string; isoYear: number; isoWeek: number; place: number }>(
  waves: readonly T[],
): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const wave of waves) {
    const key = weeklyContestKey(wave.modalityKey, wave.isoYear, wave.isoWeek);
    const list = groups.get(key) ?? [];
    list.push(wave);
    groups.set(key, list);
  }
  for (const list of groups.values()) {
    list.sort((a, b) => a.place - b.place);
  }
  return groups;
}

/** A hashtag filters the world board and renumbers the members. Nothing is re-judged. */
export function deriveLeaderboard(world: readonly WorldRow[], hashtag: string): DerivedRow[] {
  const tag = normalizeHashtag(hashtag);
  if (!tag) return [];
  return [...world]
    .filter((row) => row.hashtags.some((item) => normalizeHashtag(item) === tag))
    .sort((a, b) => a.place - b.place)
    .map((row, index) => ({
      athleteId: row.athleteId,
      worldPlace: row.place,
      derivedPlace: index + 1,
    }));
}
