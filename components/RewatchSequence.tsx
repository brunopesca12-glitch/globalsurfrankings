"use client";

import { useEffect, useRef, useState } from "react";

/** One clip at a time. A second simultaneous autoplay is what browsers drop. */
export function RewatchSequence({
  clips,
  onPlayed,
}: {
  clips: { id: string; src: string; label: string }[];
  onPlayed: (id: string) => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [index, setIndex] = useState(0);
  const clip = clips[index];

  const clipId = clip?.id;
  const clipSrc = clip?.src;
  useEffect(() => {
    const element = ref.current;
    if (!element || !clipId) return;
    void element.play().catch(() => undefined);
  }, [clipId, clipSrc]);

  if (!clip) return null;
  return (
    <figure>
      <figcaption className="mb-1 text-xs uppercase tracking-wider text-ink/60">{clip.label}</figcaption>
      <video
        ref={ref}
        key={clip.id}
        className="aspect-video w-full bg-ocean"
        controls
        playsInline
        muted
        preload="auto"
        src={clip.src}
        onPlay={() => onPlayed(clip.id)}
        onEnded={() => setIndex((current) => current + 1)}
      />
    </figure>
  );
}
