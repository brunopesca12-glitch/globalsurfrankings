"use client";

import { useState } from "react";
import { WaveClip } from "@/components/WaveClip";

/** One clip at a time. A second simultaneous autoplay is what browsers drop. */
export function RewatchSequence({
  clips,
  onPlayed,
}: {
  clips: { id: string; src: string; label: string }[];
  onPlayed: (id: string) => void;
}) {
  const [index, setIndex] = useState(0);
  const clip = clips[index];

  if (!clip) return null;
  return (
    <figure>
      <figcaption className="mb-1 text-xs uppercase tracking-wider text-ink/60">{clip.label}</figcaption>
      <WaveClip
        key={clip.id}
        className="aspect-video w-full bg-ocean"
        controls
        loop={false}
        preload="auto"
        src={clip.src}
        onPlay={() => onPlayed(clip.id)}
        onEnded={() => setIndex((current) => current + 1)}
      />
    </figure>
  );
}
