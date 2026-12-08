"use client";

import { useEffect, useRef } from "react";
import { WaveClip } from "@/components/WaveClip";
import { usePlayClock } from "@/components/use-play-clock";
import { NEIGHBOR_WATCH_MS } from "@/lib/play-time";

/**
 * The neighbors of the chosen slot, side by side so both are on screen at once
 * under the new wave. Every clip autoplays muted, loops, and plays inline (WaveClip).
 * Off screen and under reduced motion WaveClip still pauses or waits for Play.
 * Controls stay, so a clip a browser did not start can still be played by hand.
 * A neighbor counts as watched only after it really played, on screen, for a moment
 * (lib/play-time.ts); a clip that only flashed past while the page scrolled does not.
 */
export function RewatchSequence({
  clips,
  onPlayed,
  onReady,
  onLength,
}: {
  clips: { id: string; src: string; label: string }[];
  onPlayed: (id: string) => void;
  /** First moment this clip really played on screen. */
  onReady?: (id: string) => void;
  /** The clip's own length in seconds, once its player knows it. */
  onLength?: (id: string, seconds: number) => void;
}) {
  if (clips.length === 0) return null;
  return (
    <div className={clips.length > 1 ? "grid grid-cols-2 gap-3" : "grid gap-4"}>
      {clips.map((clip) => (
        <RewatchClip key={clip.id} clip={clip} onPlayed={onPlayed} onReady={onReady} onLength={onLength} />
      ))}
    </div>
  );
}

function RewatchClip({
  clip,
  onPlayed,
  onReady,
  onLength,
}: {
  clip: { id: string; src: string; label: string };
  onPlayed: (id: string) => void;
  onReady?: (id: string) => void;
  onLength?: (id: string, seconds: number) => void;
}) {
  const clock = usePlayClock();
  const started = useRef(false);
  const done = useRef(false);
  useEffect(() => {
    if (clock.playedMs > 0 && !started.current) {
      started.current = true;
      onReady?.(clip.id);
    }
    if (clock.playedMs >= NEIGHBOR_WATCH_MS && !done.current) {
      done.current = true;
      onPlayed(clip.id);
    }
  }, [clock.playedMs, clip.id, onPlayed, onReady]);
  return (
    <figure>
      <figcaption className="mb-1 text-xs uppercase tracking-wider text-ink/60">{clip.label}</figcaption>
      <WaveClip
        className="block aspect-video w-full bg-ocean"
        controls
        stallWatchdog
        preload="auto"
        src={clip.src}
        visibleThreshold={0.5}
        onVisibleChange={clock.onVisibleChange}
        onLoadedMetadata={(event) => onLength?.(clip.id, event.currentTarget.duration)}
        onTimeUpdate={clock.onTimeUpdate}
        onPause={clock.onBreak}
        onWaiting={clock.onBreak}
        onSeeking={clock.onBreak}
        onEmptied={clock.onBreak}
      />
    </figure>
  );
}
