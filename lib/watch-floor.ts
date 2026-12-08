/**
 * Watch floor for every judge action that records a result.
 *
 * Each served clip sets its own cookie. The name is an opaque code for the
 * judge, the ballot, and the clip. The value is the signed time it was served.
 * Parallel responses do not share one cookie, so one cannot erase the other.
 * Browsers keep a limited number of cookies per site. The cap below leaves
 * room for the sign-in session. A cookie can have only one path, and a vote
 * on /judge must see a clip served from /eye, so the path is /.
 *
 * A comparison (including the first), a calibration duel, a finished seat, a
 * stack placement of a finished ballot, and a saved ranking are refused until
 * every clip in that set was served and the floor has passed since the
 * latest serve. The floor is the full length of the longest clip in the set
 * (`floorMsForDurations`). When a length is not known it counts as
 * WATCH_FLOOR_MS, so the old 10 seconds is the fallback and never less.
 * The browser's own clock counts playback actually watched (lib/play-time.ts).
 */
export const WATCH_FLOOR_MS = 10_000;

/** No floor is longer than this, whatever a file says about its own length. */
export const WATCH_FLOOR_MAX_MS = 30_000;
/** No floor is shorter than this. */
export const WATCH_FLOOR_MIN_MS = 1_000;

/**
 * The floor for a set of clips: the longest known length in whole seconds, rounded up.
 * `seconds` holds one entry per clip the judge must compare; null, undefined, zero,
 * NaN and Infinity are "not known" and count as WATCH_FLOOR_MS. Nothing known: WATCH_FLOOR_MS.
 */
export function floorMsForDurations(seconds: readonly (number | null | undefined)[]): number {
  if (seconds.length === 0) return WATCH_FLOOR_MS;
  let longest = 0;
  for (const value of seconds) {
    const known = typeof value === "number" && Number.isFinite(value) && value > 0;
    const ms = known ? Math.ceil(value) * 1000 : WATCH_FLOOR_MS;
    if (ms > longest) longest = ms;
  }
  return Math.min(WATCH_FLOOR_MAX_MS, Math.max(WATCH_FLOOR_MIN_MS, longest));
}

/**
 * At most this many clip cookies. Past this, the oldest is dropped.
 * Each cookie is about 100 bytes in the request header, so 40 stay near 4 KB
 * and leave room for the session cookie under an 8 KB header.
 */
export const WATCH_CLIP_CAP = 40;

export function watchDwellMs(floorMs: number = WATCH_FLOOR_MS): number {
  return floorMs;
}
