"use client";

import { useEffect, useRef } from "react";

/**
 * Thumbnail for a public player whose src is the enveloped copy (Bruno 08/12 20:45): a surf frame of the ORIGINAL.
 * A hidden <video> of the original, paused at 0.5 s, is painted over the player while the player sits on the
 * envelope opening card (before play, and again each time the envelope loops back). The frame is also copied to a
 * canvas and set as the player's poster attribute. pointer-events: none, so the player's own controls still work.
 */
/** Envelope opening card: INTRO_S 1.0 s with a 0.3 s crossfade (lib/envelope.ts ENVELOPE_TIMING). */
const OPENING_END_S = 1.0;
const SURF_FRAME_S = 0.5;

export function SurfPoster({ frameSrc }: { frameSrc: string }) {
  const boxRef = useRef<HTMLSpanElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const frame = videoRef.current;
    const player = box?.parentElement?.querySelector<HTMLVideoElement>("video:not([data-surf-poster])") ?? null;
    if (!box || !frame || !player) return;

    const sync = () => {
      const onOpeningCard = player.currentTime < OPENING_END_S;
      box.style.opacity = onOpeningCard ? "1" : "0";
      player.classList.toggle("surf-playing", !onOpeningCard);
    };
    const events = ["play", "playing", "pause", "timeupdate", "seeked", "loadeddata"];
    for (const ev of events) player.addEventListener(ev, sync);
    sync();

    const grab = () => {
      frame.pause();
      try {
        const canvas = document.createElement("canvas");
        canvas.width = frame.videoWidth;
        canvas.height = frame.videoHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx || !canvas.width) return;
        ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);
        player.poster = canvas.toDataURL("image/jpeg", 0.8);
      } catch {
        // The paused original <video> still shows the surf frame.
      }
    };
    const seek = () => {
      frame.pause();
      if (Math.abs(frame.currentTime - SURF_FRAME_S) < 0.05) grab();
      else frame.currentTime = SURF_FRAME_S;
    };
    frame.addEventListener("loadeddata", seek);
    frame.addEventListener("seeked", grab);

    return () => {
      for (const ev of events) player.removeEventListener(ev, sync);
      frame.removeEventListener("loadeddata", seek);
      frame.removeEventListener("seeked", grab);
    };
  }, [frameSrc]);

  return (
    <span
      ref={boxRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 z-[1]"
      data-testid="surf-poster"
    >
      <video
        ref={videoRef}
        data-surf-poster
        src={frameSrc}
        muted
        playsInline
        preload="auto"
        className="absolute inset-0 h-full w-full object-cover"
      />
    </span>
  );
}
