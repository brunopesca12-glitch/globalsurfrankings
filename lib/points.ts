import { CUTOFF_BAND_POINTS, PARTICIPATION_POINTS, PLACEMENT_POINTS } from "@/lib/constitution";
import { chamberCutoff } from "@/lib/tribunal";

export function roundPoints(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Art. 19 weekly points.
 * 1st through 10th keep the table. 11th through the 20% cutoff scores 25.
 * Every place below that cutoff scores 5. The cutoff is `chamberCutoff`:
 * `ceil(0.2 × entrants)`, at least one when anyone entered. Art. 19's only
 * worked example is a field of 400, where 20% is exactly 80th.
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
  if (place <= chamberCutoff(entrants)) return CUTOFF_BAND_POINTS;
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
