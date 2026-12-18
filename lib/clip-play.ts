/**
 * A clip counts as watched only after it plays from the start to the end once.
 * Looping videos never fire `ended`, so a wrap from the end back to the start counts too.
 * Each pair starts a fresh mark: a watch in the previous pair does not carry over.
 */

export type PlayMark = { max: number; watched: boolean };

export const FRESH_PLAY: PlayMark = { max: 0, watched: false };

export function notePlayback(mark: PlayMark, current: number, duration: number): PlayMark {
  if (mark.watched) return mark;
  if (!Number.isFinite(current) || current < 0) return mark;
  const max = Math.max(mark.max, current);
  if (!Number.isFinite(duration) || duration <= 0) return { max, watched: false };
  const reachedEnd = current >= duration - 0.2;
  const looped = mark.max >= duration * 0.9 && current + 0.35 < mark.max;
  return { max, watched: reachedEnd || looped };
}

export function clock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const remain = total % 60;
  return `${minutes}:${remain.toString().padStart(2, "0")}`;
}

/** Open the clip itself, full screen. The browser leaves on Escape. */
export function openClipFullscreen(node: { requestFullscreen?: () => Promise<void> } | null): void {
  const pending = node?.requestFullscreen?.();
  pending?.catch(() => undefined);
}
