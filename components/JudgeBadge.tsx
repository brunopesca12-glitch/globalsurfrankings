"use client";

import { useEffect, useState } from "react";

/** Window event carrying the judge's fresh open-wave count (a non-negative integer). */
export const JUDGE_PENDING_EVENT = "gsr:judge-pending";

/**
 * The " (n)" after "Judge" in the header. The header lives in the root layout, which an in-app
 * navigation (e.g. the saved screen after Confirm) does not re-render, so a judging page sends
 * the fresh count with `JudgePendingSync` and this badge follows it.
 */
export function JudgeBadge({ initial }: { initial: number }) {
  const [count, setCount] = useState(initial);
  useEffect(() => {
    setCount(initial);
  }, [initial]);
  useEffect(() => {
    const onCount = (event: Event) => {
      const next = (event as CustomEvent<unknown>).detail;
      if (typeof next === "number" && Number.isInteger(next) && next >= 0) setCount(next);
    };
    window.addEventListener(JUDGE_PENDING_EVENT, onCount);
    return () => window.removeEventListener(JUDGE_PENDING_EVENT, onCount);
  }, []);
  return count > 0 ? <>{` (${count})`}</> : null;
}

/** Renders nothing; tells the header badge the count this page just read. */
export function JudgePendingSync({ count }: { count: number | null }) {
  useEffect(() => {
    if (count == null) return;
    window.dispatchEvent(new CustomEvent(JUDGE_PENDING_EVENT, { detail: count }));
  }, [count]);
  return null;
}
