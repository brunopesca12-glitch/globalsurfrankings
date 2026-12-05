"use client";

import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from "react";
import { advancePlayClock, breakPlayClock, PLAY_CLOCK_START, type PlayClock } from "@/lib/play-time";

/**
 * Real playback time of one WaveClip (see lib/play-time.ts).
 * Spread `onTimeUpdate`, `onPause`, `onWaiting`, `onSeeking` and `onEmptied` on the
 * clip and pass `onVisibleChange` with `visibleThreshold`. `lastCreditAt` is the
 * wall time of the latest sample that earned playback, for "is it counting now".
 */
export function usePlayClock() {
  const clock = useRef<PlayClock>(PLAY_CLOCK_START);
  const onScreen = useRef(true);
  const lastCredit = useRef(0);
  const [playedMs, setPlayedMs] = useState(0);
  const [lastCreditAt, setLastCreditAt] = useState(0);

  const onTimeUpdate = useCallback((event: SyntheticEvent<HTMLVideoElement>) => {
    const video = event.currentTarget;
    const tabVisible = typeof document === "undefined" || document.visibilityState === "visible";
    const before = clock.current.playedMs;
    clock.current = advancePlayClock(clock.current, {
      at: Date.now(),
      currentTime: video.currentTime,
      paused: video.paused || video.ended,
      visible: onScreen.current && tabVisible,
    });
    const after = clock.current.playedMs;
    if (after > before) {
      lastCredit.current = Date.now();
      setLastCreditAt(lastCredit.current);
      setPlayedMs(after);
    }
  }, []);

  const onBreak = useCallback(() => {
    clock.current = breakPlayClock(clock.current);
  }, []);

  const onVisibleChange = useCallback((visible: boolean) => {
    onScreen.current = visible;
    if (!visible) clock.current = breakPlayClock(clock.current);
  }, []);

  useEffect(() => {
    const leave = () => {
      if (document.visibilityState !== "visible") clock.current = breakPlayClock(clock.current);
    };
    document.addEventListener("visibilitychange", leave);
    return () => document.removeEventListener("visibilitychange", leave);
  }, []);

  return { playedMs, lastCreditAt, onTimeUpdate, onBreak, onVisibleChange };
}
