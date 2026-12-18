"use client";

import { useEffect, useRef, useState } from "react";
import { WaveClip } from "@/components/WaveClip";
import { FRESH_PLAY, clock, notePlayback, openClipFullscreen, type PlayMark } from "@/lib/clip-play";

/**
 * One judging clip. Never mirrored. A full play (start to end, including a loop back
 * to the start) calls onWatched once for this mount. Pass a new key to watch again.
 */
export function JudgeClip({
  src,
  loop,
  autoPlay,
  className,
  testId,
  fullscreen = false,
  poster,
  onWatched,
  onDuration,
}: {
  src: string;
  loop: boolean;
  autoPlay: boolean;
  className?: string;
  testId?: string;
  fullscreen?: boolean;
  poster?: string;
  onWatched?: () => void;
  onDuration?: (seconds: number) => void;
}) {
  const [mark, setMark] = useState<PlayMark>(FRESH_PLAY);
  const [now, setNow] = useState(0);
  const [dur, setDur] = useState(0);
  const told = useRef(false);
  const onWatchedRef = useRef(onWatched);
  onWatchedRef.current = onWatched;

  useEffect(() => {
    told.current = false;
    setMark(FRESH_PLAY);
    setNow(0);
  }, [src]);

  function note(current: number, duration: number) {
    setNow(current);
    if (Number.isFinite(duration) && duration > 0) setDur(duration);
    setMark((prev) => notePlayback(prev, current, duration));
  }

  useEffect(() => {
    if (!mark.watched || told.current) return;
    told.current = true;
    onWatchedRef.current?.();
  }, [mark.watched]);

  const pct = dur > 0 ? Math.min(100, Math.max(0, (now / dur) * 100)) : 0;
  return (
    <div className={`j3-vid ${className ?? ""}`}>
      <WaveClip
        src={src}
        loop={loop}
        manual={!autoPlay}
        playsInline
        preload="auto"
        poster={poster}
        className="absolute inset-0 h-full w-full object-cover"
        style={{ transform: "none" }}
        data-testid={testId}
        onLoadedMetadata={(event) => {
          const duration = event.currentTarget.duration;
          if (Number.isFinite(duration)) {
            setDur(duration);
            onDuration?.(duration);
          }
        }}
        onTimeUpdate={(event) => note(event.currentTarget.currentTime, event.currentTarget.duration)}
        onEnded={(event) => note(event.currentTarget.duration || dur, event.currentTarget.duration || dur)}
        onClick={(event) => {
          if (!fullscreen) return;
          const node = event.currentTarget;
          if (node.paused) node.play()?.catch(() => undefined);
          openClipFullscreen(node);
        }}
      />
      <div className="j3-tc">
        {clock(now)} / {clock(dur)}
      </div>
      <div className="j3-pbar">
        <i style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
