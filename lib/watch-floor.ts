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
 * every clip in that set was served and 10 seconds have passed since the
 * latest serve. The server does not read the file length. The wait is always
 * 10 seconds.
 */
export const WATCH_FLOOR_MS = 10_000;

/**
 * At most this many clip cookies. Past this, the oldest is dropped.
 * Each cookie is about 100 bytes in the request header, so 40 stay near 4 KB
 * and leave room for the session cookie under an 8 KB header.
 */
export const WATCH_CLIP_CAP = 40;

export function watchDwellMs(): number {
  return WATCH_FLOOR_MS;
}
