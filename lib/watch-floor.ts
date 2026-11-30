/**
 * Watch floor for a comparison or a ranking.
 *
 * The signed cookie records when each clip was served, and the clip length
 * when the server knows it. A vote is refused until every clip in the set was
 * served and this long has passed since the latest of those serves:
 * the shorter known length, and never more than 10 seconds. If any length is
 * unknown, the wait is 10 seconds.
 */
export const WATCH_FLOOR_MS = 10_000;

export function watchDwellMs(durationsMs: readonly (number | null | undefined)[]): number {
  if (durationsMs.length === 0) return WATCH_FLOOR_MS;
  const known = durationsMs.every((value) => typeof value === "number" && Number.isFinite(value) && value > 0);
  if (!known) return WATCH_FLOOR_MS;
  return Math.min(WATCH_FLOOR_MS, ...(durationsMs as number[]));
}
