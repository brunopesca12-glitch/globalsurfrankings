/**
 * Real playback time of one clip, for the watch floor on the list screen (the longest clip's full length).
 *
 * The browser's own "loaded", "canplay" and "playing" events are not proof that
 * frames are moving: WebKit can fire them while the clip sits at t≈0.3 s for a
 * second or more, and a clip that is off screen or paused is not being watched.
 * So the clock only moves between two `timeupdate` samples when the clip is
 * playing, is on screen, and its currentTime really advanced by about as much as
 * the wall clock did. A seek forward, a loop wrap, a pause, a stall or a hidden
 * tab earns nothing. The server floor (lib/watch-floor.ts) is the same length, counted from the serve.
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

/** A clip that should be playing but whose currentTime has not moved this long gets play() again. */
export const STALL_RETRY_MS = 1_500;
/** Still frozen this long after that retry: show a large play button over the clip. */
export const STALL_GIVE_UP_MS = 3_000;

export type StallWatch = { time: number; since: number; retried: boolean; reloaded?: boolean };

/**
 * retry: nudge the element (pause, seek to where it stands, play). WebKit can keep a frozen
 *   element frozen through a plain play() that resolves (paused is already false), GD-45 N2.
 * reload: still frozen: reload the file, seek back, play, and show the big button.
 * button: keep the button up.
 */
export type StallStep = { watch: StallWatch; action: "none" | "retry" | "reload" | "button" };

/**
 * One tick of the stall watchdog. Only call it for a clip that is on screen, wants to
 * play, and is not paused. WebKit can report paused=false, readyState 4 and a frozen
 * currentTime after the clip was scrolled out and back. Moving time resets the watch.
 */
export function stallStep(watch: StallWatch | null, sample: { at: number; currentTime: number }): StallStep {
  if (!watch || Math.abs(sample.currentTime - watch.time) > 0.01) {
    return { watch: { time: sample.currentTime, since: sample.at, retried: false }, action: "none" };
  }
  const frozenMs = sample.at - watch.since;
  if (frozenMs >= STALL_GIVE_UP_MS && watch.retried) {
    return watch.reloaded ? { watch, action: "button" } : { watch: { ...watch, reloaded: true }, action: "reload" };
  }
  if (frozenMs >= STALL_RETRY_MS && !watch.retried) return { watch: { ...watch, retried: true }, action: "retry" };
  return { watch, action: "none" };
}
