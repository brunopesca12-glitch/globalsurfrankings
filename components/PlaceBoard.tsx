"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { placeWaveState } from "@/app/actions/ballot";
import { RewatchSequence } from "@/components/RewatchSequence";
import { usePlayClock } from "@/components/use-play-clock";
import { WaveClip } from "@/components/WaveClip";
import { insertionConfirmReady } from "@/lib/insert-list";
import { copy } from "@/lib/i18n";
import type { Locale } from "@/lib/locale-path";
import {
  alignedFloorFrom,
  confirmGate,
  floorFromRemaining,
  PLACE_IDLE,
  placeErrorMessage,
  recheckHref,
  retryLabel,
  saveUnconfirmed,
  startNavWatch,
  startSaveWatch,
  watchSecondsLeft,
  type PlaceState,
  type SaveStage,
} from "@/lib/place-confirm";
import { WATCH_FLOOR_MS } from "@/lib/watch-floor";

export type StackTile = { rank: number; entryId: string; src: string };

/**
 * One new wave inserted into the judge's own list.
 * Choose a slot, rewatch the neighbors, then confirm.
 * Confirm shows a live "Watch X more s" until the new wave has really played for
 * 10 s, and every disabled state says why. The count follows the new wave's real
 * playback (currentTime advancing while it plays and is on screen, lib/play-time.ts),
 * not the time since the page loaded or since a "canplay" event. The new wave sticks
 * under the header, so it stays on screen and playing while the judge picks a slot
 * and rewatches the two neighbors side by side. A save loads the saved screen; a
 * refusal or a failure stays on this screen with a message. A watch refusal
 * re-arms the countdown from the remaining time the server returned.
 */
export function PlaceBoard({
  ballotId,
  incomingSrc,
  eventLine,
  tiles,
  counter,
  locale = "en",
}: {
  ballotId: string;
  incomingSrc: string;
  eventLine: string;
  tiles: StackTile[];
  counter: string;
  locale?: Locale;
}) {
  const t = copy(locale);
  const [slot, setSlot] = useState<number | null>(null);
  const [watchedNew, setWatchedNew] = useState(false);
  const [watchedAbove, setWatchedAbove] = useState(false);
  const [watchedBelow, setWatchedBelow] = useState(false);

  const neighborReadyAt = useRef<Partial<Record<"above" | "below", number>>>({});
  const slotRef = useRef<number | null>(null);
  const [neighborFloorFrom, setNeighborFloorFrom] = useState<number | null>(null);
  const [serverFloorFrom, setServerFloorFrom] = useState<number | null>(null);
  const [now, setNow] = useState<number>(0);
  const [stickyTop, setStickyTop] = useState<number>(72);
  const panelRef = useRef<HTMLFormElement | null>(null);
  const incomingRef = useRef<HTMLElement | null>(null);
  const incoming = usePlayClock();
  const [state, formAction, pending] = useActionState(
    // A save that throws is a network state, never a thrown error. The wait is NOT bounded here:
    // React holds this action's state update until the server action answers, so a timeout
    // resolved from this promise never shows while the response is held (GD-45 N1).
    (previous: PlaceState, formData: FormData): Promise<PlaceState> =>
      placeWaveState(previous, formData).catch((): PlaceState => ({ status: "error", code: "network" })),
    PLACE_IDLE,
  );
  // The save's own clock: plain local state set from timers started when `pending` turns on.
  // It shows "Still saving…" at 8 s and the retry at 20 s even while the action is pending.
  const [saveStage, setSaveStage] = useState<SaveStage>("idle");
  useEffect(() => {
    if (!pending) {
      setSaveStage("idle");
      return;
    }
    return startSaveWatch(setSaveStage);
  }, [pending]);
  const timedOut = pending && saveStage === "timeout";
  const stillSaving = pending && saveStage === "still";
  const navigating = state.status === "sealed" || state.status === "signin";
  // Second leg of the 20 s clock (GD-45 P1): the seal came back and the page is leaving, but the
  // next screen did not load. Own timer again: it must not wait for the navigation to finish.
  const [navTimedOut, setNavTimedOut] = useState(false);
  useEffect(() => {
    if (!navigating) {
      setNavTimedOut(false);
      return;
    }
    return startNavWatch(() => setNavTimedOut(true));
  }, [navigating]);
  const navStuck = navigating && navTimedOut;
  const unconfirmed = navStuck || (!navigating && (timedOut || saveUnconfirmed(state)));
  // GD-45 P3: on a phone the fixed bottom bar can sit over the retry hint. When the retry shows,
  // move the page just enough to bring the hint above the bar.
  useEffect(() => {
    if (!unconfirmed) return;
    const frame = window.requestAnimationFrame(() => {
      const hint = document.getElementById("confirm-reason");
      if (!hint) return;
      const bar = document.querySelector<HTMLElement>("nav.fixed.bottom-0");
      const limit = bar ? bar.getBoundingClientRect().top : window.innerHeight;
      const overlap = hint.getBoundingClientRect().bottom + 12 - limit;
      if (overlap > 0) window.scrollBy({ top: overlap, behavior: "smooth" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [unconfirmed]);

  function neighborIdsFor(place: number): ("above" | "below")[] {
    const ids: ("above" | "below")[] = [];
    if (place > 1) ids.push("above");
    if (place <= tiles.length) ids.push("below");
    return ids;
  }

  /** Wall-clock floor for the neighbors: the latest moment one of them first really played. */
  function computeNeighborFloor(place: number): number | null {
    const ids = neighborIdsFor(place);
    if (ids.length === 0) return null;
    const times = ids.map((id) => neighborReadyAt.current[id]);
    if (times.some((at) => at == null)) return null;
    return Math.max(...(times as number[]));
  }

  function noteNeighborReady(id: string) {
    if (id !== "above" && id !== "below") return;
    if (neighborReadyAt.current[id] == null) neighborReadyAt.current[id] = Date.now();
    const place = slotRef.current;
    if (place != null) setNeighborFloorFrom(computeNeighborFloor(place));
  }

  useEffect(() => {
    setNow(Date.now());
  }, []);

  // The site header is sticky. The new wave sticks right under it, whatever its height.
  useEffect(() => {
    const header = document.querySelector("header");
    if (!header) return;
    const measure = () => setStickyTop(Math.ceil(header.getBoundingClientRect().height));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (state.status === "sealed" || state.status === "signin") {
      window.location.assign(state.href);
    } else if (state.status === "error" && state.code === "watch") {
      const at = Date.now();
      setServerFloorFrom(floorFromRemaining(state.remainingMs ?? WATCH_FLOOR_MS, at));
      setNow(at);
    }
  }, [state]);

  // Bring the neighbors up under the new wave. Never scroll the new wave out of sight:
  // it is sticky, so the panel stops just below it.
  useEffect(() => {
    if (slot == null) return;
    const panel = panelRef.current;
    if (!panel) return;
    const stuck = (incomingRef.current?.getBoundingClientRect().height ?? 0) + stickyTop + 8;
    const box = panel.getBoundingClientRect();
    if (box.top >= stuck && box.bottom <= window.innerHeight) return;
    window.scrollTo({ top: Math.max(0, box.top + window.scrollY - stuck), behavior: "smooth" });
    // Only when the slot changes, not on every header resize.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot]);

  function choose(place: number) {
    slotRef.current = place;
    setSlot(place);
    setWatchedAbove(false);
    setWatchedBelow(false);
    neighborReadyAt.current = {};
    setNeighborFloorFrom(null);
    setNow(Date.now());
  }

  const wallFloorFrom = alignedFloorFrom(neighborFloorFrom, serverFloorFrom);
  const left = watchSecondsLeft({ playedMs: incoming.playedMs, wallFloorFrom, now });
  const incomingCounting = now - incoming.lastCreditAt < 1_200;
  useEffect(() => {
    if (slot == null || left <= 0) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [slot, left]);

  const aboveTile = slot != null && slot > 1 ? tiles[slot - 2] : null;
  const belowTile = slot != null && slot <= tiles.length ? tiles[slot - 1] : null;
  const gate = confirmGate(
    {
      pending: pending && !timedOut,
      navigating: navigating && !navStuck,
      watchedNew,
      needAbove: aboveTile != null,
      needBelow: belowTile != null,
      watchedAbove,
      watchedBelow,
      secondsLeft: left,
      confirmLabel: t.confirmPlace,
      newWaveCounting: incomingCounting,
      stillSaving,
      unconfirmed,
    },
    locale,
  );
  const ready =
    slot != null &&
    !gate.disabled &&
    insertionConfirmReady({
      stackLength: tiles.length,
      place: slot,
      watchedNew,
      watchedAbove,
      watchedBelow,
    });
  // The failure line clears the moment a seal arrives, and while a new save is running.
  const failure = navStuck
    ? placeErrorMessage("nextScreen", locale)
    : navigating
    ? null
    : timedOut
      ? placeErrorMessage("timeout", locale)
      : state.status === "error" && !pending
        ? placeErrorMessage(state.code, locale)
        : null;

  return (
    <div className="mx-auto max-w-xl">
      <p className="text-sm text-ink/70" role="status">
        {counter}
      </p>
      <p className="mt-2 text-sm text-ink/70">{eventLine}</p>
      <h1 className="mt-1 font-serif text-4xl">{t.listTitle}</h1>
      <p className="mt-3 text-ink/75">{t.listHelp}</p>

      <figure
        ref={incomingRef}
        className="sticky z-30 -mx-4 mt-6 bg-paper px-4 pb-2 pt-2 md:mx-0 md:px-0"
        style={{ top: stickyTop }}
      >
        <figcaption className="mb-2 text-xs uppercase tracking-wider text-ink/60">{t.newWave}</figcaption>
        <WaveClip
          className="block aspect-video max-h-[max(24svh,9rem)] w-full bg-ocean md:max-h-[min(24svh,14rem)]"
          controls
          stallWatchdog
          preload="auto"
          src={incomingSrc}
          visibleThreshold={0.5}
          onVisibleChange={incoming.onVisibleChange}
          onPlay={() => setWatchedNew(true)}
          onTimeUpdate={incoming.onTimeUpdate}
          onPause={incoming.onBreak}
          onWaiting={incoming.onBreak}
          onSeeking={incoming.onBreak}
          onEmptied={incoming.onBreak}
        />
      </figure>

      {tiles.length === 0 ? (
        <button className="mt-4 min-h-14 w-full bg-ocean px-4 py-3 text-paper disabled:opacity-40" type="button" onClick={() => choose(1)} disabled={pending || navigating}>
          {t.placeFirst}
        </button>
      ) : (
        <ol className="mt-6">
          <li>
            <button className="min-h-11 w-full text-left text-sm text-ocean disabled:opacity-40" type="button" onClick={() => choose(1)} disabled={pending || navigating}>
              {t.placeAboveThis}
            </button>
          </li>
          {tiles.map((tile) => (
            <li key={tile.entryId} className="mt-2">
              <div className="flex items-center gap-3 border border-line bg-white px-2 py-2">
                <span className="w-8 font-serif text-2xl">{tile.rank}</span>
                <WaveClip className="h-12 w-20 bg-ocean object-cover" preload="metadata" src={tile.src} />
              </div>
              <button className="min-h-11 w-full text-left text-sm text-ocean disabled:opacity-40" type="button" onClick={() => choose(tile.rank + 1)} disabled={pending || navigating}>
                {t.placeBelowThis}
              </button>
            </li>
          ))}
        </ol>
      )}

      {slot != null ? (
        <form action={formAction} ref={panelRef} aria-busy={pending || navigating} className="mt-6 border border-line bg-white p-4">
          {aboveTile || belowTile ? <p className="font-serif text-2xl">{t.rewatchNeighbors}</p> : null}
          <div className="mt-4">
            <RewatchSequence
              key={slot}
              clips={[
                ...(aboveTile ? [{ id: "above", src: aboveTile.src, label: t.waveAbove }] : []),
                ...(belowTile ? [{ id: "below", src: belowTile.src, label: t.waveBelow }] : []),
              ]}
              onPlayed={(id) => {
                if (id === "above") setWatchedAbove(true);
                if (id === "below") setWatchedBelow(true);
              }}
              onReady={noteNeighborReady}
            />
          </div>
          <input type="hidden" name="ballotId" value={ballotId} />
          <input type="hidden" name="place" value={slot} />
          {failure ? (
            <p className="mt-4 border border-line bg-paper px-3 py-3 text-base text-stamp" role="alert">
              {failure}
              {unconfirmed && slot != null ? (
                <button
                  type="button"
                  className="mt-3 block min-h-12 w-full bg-ocean px-4 py-3 text-paper"
                  onClick={() => window.location.assign(recheckHref(locale, ballotId, slot))}
                >
                  {retryLabel(locale)}
                </button>
              ) : null}
            </p>
          ) : null}
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button className="min-h-12 border border-line" type="button" onClick={() => {
                slotRef.current = null;
                setSlot(null);
              }} disabled={pending || navigating}>
              {t.cancelPlace}
            </button>
            <button
              className="min-h-12 bg-ocean text-paper disabled:opacity-40"
              type="submit"
              disabled={!ready}
              aria-describedby={gate.reason ? "confirm-reason" : undefined}
            >
              {gate.label}
            </button>
          </div>
          {gate.reason ? (
            <p
              id="confirm-reason"
              className={`mt-3 text-sm text-ink/70${pending || navigating ? " animate-pulse font-medium text-ink" : ""}`}
              aria-live="polite"
            >
              {gate.reason}
            </p>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}
