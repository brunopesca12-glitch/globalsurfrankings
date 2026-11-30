/**
 * Watch floor for every judge action that records a result.
 *
 * The signed cookie records when each clip was served. It keeps clips from
 * every ballot, not one. A comparison (including the first), a calibration
 * duel, a finished seat, a stack placement, and a saved ranking are refused
 * until every clip in that set was served and 10 seconds have passed since
 * the latest serve. The server does not know the clip length, so the wait is
 * always 10 seconds.
 */
export const WATCH_FLOOR_MS = 10_000;

export function watchDwellMs(): number {
  return WATCH_FLOOR_MS;
}
