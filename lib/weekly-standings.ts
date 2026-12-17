import type { College, CollegeBallot } from "@/lib/median";
import { compareRankedWaves } from "@/lib/median";
import { placementPoints } from "@/lib/points";

export type StandingWave = {
  id: string;
  createdAt: number;
  seats: readonly CollegeBallot[];
};

/** Best first. Art. 14 drops colleges only to break a tie, then the earlier wave. */
export function orderByResultant(waves: readonly StandingWave[]): StandingWave[] {
  return [...waves].sort((a, b) =>
    compareRankedWaves(
      { id: a.id, createdAt: a.createdAt, seats: a.seats },
      { id: b.id, createdAt: b.createdAt, seats: b.seats },
    ),
  );
}

/**
 * Weekly place of each wave that is scoring now, among that week's qualifying waves.
 * Waves that already have a weekly place stay where they are: this map names only the newcomers.
 */
export function weeklyPlaceForNew(newcomers: readonly StandingWave[], already: readonly StandingWave[]): Map<string, number> {
  const ordered = orderByResultant([...already, ...newcomers]);
  const rank = new Map<string, number>();
  ordered.forEach((wave, index) => rank.set(wave.id, index + 1));
  const places = new Map<string, number>();
  for (const wave of newcomers) {
    const place = rank.get(wave.id);
    if (place != null) places.set(wave.id, place);
  }
  return places;
}

/** 1..n for one week's remaining waves, best resultant first. Used when fraud removes a wave. */
export function weeklyPlacesInOrder(waves: readonly StandingWave[]): Map<string, number> {
  const ordered = orderByResultant(waves);
  const places = new Map<string, number>();
  ordered.forEach((wave, index) => places.set(wave.id, index + 1));
  return places;
}

/**
 * Points come from the weekly place. A wave scored before weekly places existed
 * keeps the points of its cumulative board place.
 */
export function pointsForWave(input: {
  weeklyPlace: number | null | undefined;
  boardPlace: number;
  weeklyEntrants: number;
  boardEntrants: number;
}): number {
  if (input.weeklyPlace != null && input.weeklyPlace > 0) {
    return placementPoints(input.weeklyPlace, Math.max(input.weeklyEntrants, input.weeklyPlace));
  }
  return placementPoints(input.boardPlace, input.boardEntrants);
}

export type { College };
