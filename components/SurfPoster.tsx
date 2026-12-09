"use client";

import { useEffect, useRef } from "react";
import { skipEnvelopeCards } from "@/lib/envelope";

/**
 * Thumbnail for a public player whose src is the enveloped copy (Bruno 08/12 20:45): a surf frame of the ORIGINAL.
 * The frame is decoded off-DOM from the original (paused at 0.5 s) into a canvas, and set as the player's `poster`
 * attribute, so the browser paints it before play. On the platform the enveloped copy starts at the wave
 * (past the 1.0 s opening card) and loops back to the wave, before the 1.5 s closing card; the downloaded file keeps
 * both cards. No second video element in the page: WaveClip stays the only video component.
 */
const SURF_FRAME_S = 0.5;
export function SurfPoster({ frameSrc }: { frameSrc: string }) {
  const anchorRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const player = anchorRef.current?.parentElement?.querySelector<HTMLVideoElement>("video") ?? null;
    if (!player) return;
    const skip = () => {
      const next = skipEnvelopeCards(player.currentTime, player.duration);
      if (next != null) {
        try {
          player.currentTime = next;
        } catch {
          // Not seekable yet.
        }
      }
    };
    const playerEvents = ["loadedmetadata", "play", "playing", "timeupdate", "seeked"];
    for (const ev of playerEvents) player.addEventListener(ev, skip);
    let cancelled = false;
    const frame = document.createElement("video");
    frame.muted = true;
    frame.playsInline = true;
    frame.preload = "auto";

    const grab = () => {
      if (cancelled) return;
      frame.pause();
      try {
        const canvas = document.createElement("canvas");
        canvas.width = frame.videoWidth;
        canvas.height = frame.videoHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx || !canvas.width) return;
        ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);
        player.poster = canvas.toDataURL("image/jpeg", 0.82);
      } catch {
        // No poster: the player shows its own frames, as before.
      }
    };
    const seek = () => {
      frame.pause();
      if (Math.abs(frame.currentTime - SURF_FRAME_S) < 0.05) grab();
      else frame.currentTime = SURF_FRAME_S;
    };
    frame.addEventListener("loadeddata", seek);
    frame.addEventListener("seeked", grab);
    frame.src = frameSrc;

    return () => {
      cancelled = true;
      for (const ev of playerEvents) player.removeEventListener(ev, skip);
      frame.removeEventListener("loadeddata", seek);
      frame.removeEventListener("seeked", grab);
      frame.removeAttribute("src");
      frame.load();
    };
  }, [frameSrc]);

  return <span ref={anchorRef} hidden aria-hidden data-testid="surf-poster" />;
}
