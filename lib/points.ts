import { PARTICIPATION_POINTS, PLACEMENT_POINTS } from "@/lib/constitution";

export function roundPoints(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Art. 19 weekly points.
 * 1st through 22nd keep the table. 23rd onward scores 5.
 * The 20% field cutoff does not apply to points. It remains the prize rule in Art. 29.
 * Art. 19's worked example is a field of 400: 11th scores 37, 22nd scores 7,
 * and 23rd through 400th score 5.
 */
export function placementPoints(place: number, entrants: number): number {
  if (!Number.isInteger(place) || !Number.isInteger(entrants)) {
    throw new Error("place and entrants must be integers");
  }
  if (entrants < 0) {
    throw new Error("entrants must be a non-negative integer");
  }
  if (place < 1 || place > entrants) return 0;
  if (place <= PLACEMENT_POINTS.length) return PLACEMENT_POINTS[place - 1]!;
  return PARTICIPATION_POINTS;
}

export type EventResult = {
  athleteId: string;
  eventKey: string;
  place: number;
  entrants: number;
};

/** The category world ranking is the sum of an athlete's event points. */
export function seasonPoints(results: readonly EventResult[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const result of results) {
    const points = placementPoints(result.place, result.entrants);
    totals.set(result.athleteId, roundPoints((totals.get(result.athleteId) ?? 0) + points));
  }
  return totals;
}
