/**
 * Real playback time of one clip, for the 10 s watch floor on the list screen.
 *
 * The browser's own "loaded", "canplay" and "playing" events are not proof that
 * frames are moving: WebKit can fire them while the clip sits at t≈0.3 s for a
 * second or more, and a clip that is off screen or paused is not being watched.
 * So the clock only moves between two `timeupdate` samples when the clip is
 * playing, is on screen, and its currentTime really advanced by about as much as
 * the wall clock did. A seek forward, a loop wrap, a pause, a stall or a hidden
 * tab earns nothing. The server floor (lib/watch-floor.ts) is unchanged.
 */
export type PlaySample = {
  /** Date.now() at the sample. */
  at: number;
  /** HTMLMediaElement.currentTime, in seconds. */
  currentTime: number;
  paused: boolean;
  /** On screen and the tab is visible. */
  visible: boolean;
};

export type PlayClock = { playedMs: number; last: PlaySample | null };

export const PLAY_CLOCK_START: PlayClock = { playedMs: 0, last: null };

/** Slack for timer jitter between two timeupdate events. */
export const PLAY_JITTER_MS = 400;

/** A sample gap longer than this is a stall or a throttled tab, not playback. */
export const PLAY_MAX_GAP_MS = 2_000;

/** A neighbor counts as watched after this much real, on-screen playback. */
export const NEIGHBOR_WATCH_MS = 2_000;

export function advancePlayClock(clock: PlayClock, sample: PlaySample): PlayClock {
  if (sample.paused || !sample.visible || !Number.isFinite(sample.currentTime)) {
    return { playedMs: clock.playedMs, last: null };
  }
  const last = clock.last;
  if (!last) return { playedMs: clock.playedMs, last: sample };
  const wallMs = sample.at - last.at;
  const mediaMs = (sample.currentTime - last.currentTime) * 1000;
  const credible = mediaMs > 0 && wallMs > 0 && wallMs <= PLAY_MAX_GAP_MS && mediaMs <= wallMs + PLAY_JITTER_MS;
  if (!credible) return { playedMs: clock.playedMs, last: sample };
  return { playedMs: clock.playedMs + Math.min(mediaMs, wallMs), last: sample };
}

/** A pause, a stall, a seek or leaving the screen ends the current stretch without erasing what was earned. */
export function breakPlayClock(clock: PlayClock): PlayClock {
  return clock.last ? { playedMs: clock.playedMs, last: null } : clock;
}
