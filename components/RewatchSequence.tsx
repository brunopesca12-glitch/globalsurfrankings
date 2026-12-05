"use client";

import { WaveClip } from "@/components/WaveClip";

/**
 * The neighbors of the chosen slot, all on screen at once.
 * Every clip autoplays muted, loops, and plays inline (WaveClip). Off screen and
 * under reduced motion WaveClip still pauses or waits for Play. Controls stay, so a
 * clip a browser did not start can still be played by hand.
 */
export function RewatchSequence({
  clips,
  onPlayed,
  onReady,
}: {
  clips: { id: string; src: string; label: string }[];
  onPlayed: (id: string) => void;
  onReady?: (id: string) => void;
}) {
  if (clips.length === 0) return null;
  return (
    <div className="grid gap-4">
      {clips.map((clip) => (
        <figure key={clip.id}>
          <figcaption className="mb-1 text-xs uppercase tracking-wider text-ink/60">{clip.label}</figcaption>
          <WaveClip
            className="aspect-video w-full bg-ocean"
            controls
            preload="auto"
            src={clip.src}
            onPlay={() => onPlayed(clip.id)}
            onLoadedData={() => onReady?.(clip.id)}
            onPlaying={() => onReady?.(clip.id)}
          />
        </figure>
      ))}
    </div>
  );
}
