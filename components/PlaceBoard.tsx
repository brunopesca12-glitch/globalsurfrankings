"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { placeWaveState } from "@/app/actions/ballot";
import { RewatchSequence } from "@/components/RewatchSequence";
import { StackFeed } from "@/components/StackFeed";
import { usePlayClock } from "@/components/use-play-clock";
import { WaveClip } from "@/components/WaveClip";
import { insertionConfirmReady } from "@/lib/insert-list";
import { copy } from "@/lib/i18n";
import type { Locale } from "@/lib/locale-path";
import {
  alignedFloorFrom,
  confirmGate,
  deskHref,
  floorFromRemaining,
  LEFT_JUDGING_MS,
  PLACE_IDLE,
  placeErrorMessage,
  recheckHref,
  retryLabel,
  saveUnconfirmed,
  startSaveWatch,
  watchSecondsLeft,
  type PlaceState,
  type SaveStage,
} from "@/lib/place-confirm";
import { DESKTOP_QUERY, FEED_COPY, gapText, placeStorageKey, validPlace } from "@/lib/stack-feed";
import { floorMsForDurations } from "@/lib/watch-floor";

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
 *
 * Desktop (md and up) has two columns: the new wave and the confirm panel stay fixed on the
 * left, and the whole list scrolls on the right with a playable clip per wave and a "Place here"
 * between every two (components/StackFeed.tsx). The picked place is kept per ballot for a
 * reload; every watch gate starts again after a reload. Below md the layout is the one above,
 * unchanged. List clips render only once the breakpoint is known, so a desktop never fetches
 * the small list clips it does not show.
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
  // Each clip's own length in seconds, from its player. The floor is the longest clip in the comparison.
  const [lengths, setLengths] = useState<{ incoming: number | null; above: number | null; below: number | null }>({
    incoming: null,
    above: null,
    below: null,
  });
  const [stickyTop, setStickyTop] = useState<number>(72);
  const panelRef = useRef<HTMLFormElement | null>(null);
  const incomingRef = useRef<HTMLElement | null>(null);
  const incoming = usePlayClock();
  // The longest clip in this comparison: the new wave and the neighbours of the chosen place.
  // A length the player has not reported yet counts as the old 10 s (lib/watch-floor.ts).
  const floorMs = floorMsForDurations([
    lengths.incoming,
    ...(slot != null && slot > 1 ? [lengths.above] : []),
    ...(slot != null && slot <= tiles.length ? [lengths.below] : []),
  ]);
  const floorRef = useRef(floorMs);
  floorRef.current = floorMs;
  // null until mounted: the server does not know the screen width.
  const [desktop, setDesktop] = useState<boolean | null>(null);
  const restored = useRef(false);
  const restorePending = useRef(false);
  const leftRef = useRef<HTMLDivElement | null>(null);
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
  const unconfirmed = !navigating && (timedOut || saveUnconfirmed(state));
  // The wave left judging while this screen was open. There is nothing to retry.
  const gone = state.status === "error" && state.code === "left";

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_QUERY);
    const apply = () => setDesktop(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  /** Scroll the page so the picked gap in the list sits in the upper third of the screen. */
  function showPick() {
    const marker = document.querySelector<HTMLElement>('[data-testid="feed-pick"]');
    if (!marker) return;
    const box = marker.getBoundingClientRect();
    window.scrollTo({ top: Math.max(0, box.top + window.scrollY - window.innerHeight / 3), behavior: "smooth" });
  }

  function forgetPick() {
    try {
      window.sessionStorage.removeItem(placeStorageKey(ballotId));
    } catch {
      // Storage off: nothing was kept.
    }
  }

  // Desktop reload: bring back the place picked before the reload. Only the place; the new
  // wave, the neighbours and the 10 s floor are all watched again.
  useEffect(() => {
    if (desktop !== true || restored.current) return;
    restored.current = true;
    let saved: string | null = null;
    try {
      saved = window.sessionStorage.getItem(placeStorageKey(ballotId));
    } catch {
      saved = null;
    }
    const place = validPlace(saved, tiles.length);
    if (place == null || tiles.length === 0) return;
    restorePending.current = true;
    choose(place);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desktop]);

  // After a restored pick renders, show it in the list.
  useEffect(() => {
    if (!desktop || slot == null || !restorePending.current) return;
    restorePending.current = false;
    const timer = window.setTimeout(showPick, 50);
    return () => window.clearTimeout(timer);
  }, [desktop, slot]);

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
      if (state.status === "sealed") {
        try {
          window.sessionStorage.removeItem(placeStorageKey(ballotId));
        } catch {
          // Storage off: nothing was kept.
        }
      }
      window.location.assign(state.href);
    } else if (state.status === "error" && state.code === "watch") {
      const at = Date.now();
      const floor = floorRef.current;
      setServerFloorFrom(floorFromRemaining(state.remainingMs ?? floor, at, floor));
      setNow(at);
    } else if (state.status === "error" && state.code === "left") {
      // A plain timer, outside the action (GD-45 N1): show the message, then load the refreshed desk.
      const timer = window.setTimeout(() => window.location.assign(deskHref(locale)), LEFT_JUDGING_MS);
      return () => window.clearTimeout(timer);
    }
  }, [state, locale, ballotId]);

  // Bring the neighbors up under the new wave. Never scroll the new wave out of sight:
  // it is sticky, so the panel stops just below it.
  // Desktop, short screen: the left column scrolls on its own. After a pick, show its bottom so
  // the neighbours and Confirm are in view; the new wave stays at least half on screen.
  useEffect(() => {
    if (slot == null || !desktop) return;
    const left = leftRef.current;
    if (left && left.scrollHeight > left.clientHeight) left.scrollTop = left.scrollHeight;
  }, [slot, desktop]);

  useEffect(() => {
    if (slot == null || desktop) return;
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
    if (desktop) {
      try {
        window.sessionStorage.setItem(placeStorageKey(ballotId), String(place));
      } catch {
        // Storage off: the pick still works, it is only not kept for a reload.
      }
    }
    slotRef.current = place;
    setSlot(place);
    setWatchedAbove(false);
    setWatchedBelow(false);
    neighborReadyAt.current = {};
    setNeighborFloorFrom(null);
    setLengths((prev) => ({ ...prev, above: null, below: null }));
    setNow(Date.now());
  }

  const aboveTile = slot != null && slot > 1 ? tiles[slot - 2] : null;
  const belowTile = slot != null && slot <= tiles.length ? tiles[slot - 1] : null;
  const wallFloorFrom = alignedFloorFrom(neighborFloorFrom, serverFloorFrom);
  const left = watchSecondsLeft({ playedMs: incoming.playedMs, wallFloorFrom, now }, floorMs);
  const incomingCounting = now - incoming.lastCreditAt < 1_200;
  useEffect(() => {
    if (slot == null || left <= 0) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [slot, left]);

  const gate = confirmGate(
    {
      pending: pending && !timedOut,
      navigating,
      watchedNew,
      needAbove: aboveTile != null,
      needBelow: belowTile != null,
      watchedAbove,
      watchedBelow,
      secondsLeft: left,
      floorSeconds: Math.round(floorMs / 1000),
      confirmLabel: t.confirmPlace,
      newWaveCounting: incomingCounting,
      stillSaving,
      unconfirmed,
      gone,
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
  const failure = navigating
    ? null
    : timedOut
      ? placeErrorMessage("timeout", locale)
      : state.status === "error" && !pending
        ? placeErrorMessage(state.code, locale)
        : null;

  const feed = FEED_COPY[locale === "pt" ? "pt" : "en"];
  const panel =
    slot != null ? (
      <form action={formAction} ref={panelRef} aria-busy={pending || navigating} className="mt-6 border border-line bg-white p-4 md:mt-3 md:p-3" data-testid="place-panel">
        {desktop ? (
          <div className="mb-2 flex flex-wrap items-baseline gap-x-3 border-b border-line pb-2" data-testid="pick-summary" title={feed.changePick}>
            <span className="text-xs uppercase tracking-wider text-ink/60">{feed.yourPick}</span>
            <span className="font-serif text-lg">{gapText(locale, slot, tiles.length)}</span>
            <button type="button" className="ml-auto min-h-8 text-sm text-ocean underline" onClick={showPick}>
              {feed.showPick}
            </button>
          </div>
        ) : null}
        {aboveTile || belowTile ? <p className="font-serif text-2xl md:text-lg">{t.rewatchNeighbors}</p> : null}
        <div className="mt-4 md:mt-2">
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
            onLength={(id, seconds) => setLengths((prev) => ({ ...prev, [id]: seconds }))}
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
        <div className="mt-4 grid grid-cols-2 gap-3 md:mt-3">
          <button className="min-h-12 border border-line" type="button" onClick={() => {
              slotRef.current = null;
              setSlot(null);
              forgetPick();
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
    ) : null;

  return (
    <div className="mx-auto max-w-xl md:grid md:max-w-none md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:items-start md:gap-8">
      {/* Below md this wrapper is display: contents, so the page reads exactly as before. */}
      <div
        ref={leftRef}
        className="contents md:sticky md:z-30 md:block md:self-start md:overflow-y-auto md:bg-paper md:pb-4"
        style={desktop ? { top: stickyTop, maxHeight: `calc(100svh - ${stickyTop}px)` } : undefined}
        data-testid="place-left"
      >
        {counter ? (
          <p className="text-sm text-ink/70" role="status">
            {counter}
          </p>
        ) : null}
        <p className="mt-2 text-sm text-ink/70">{eventLine}</p>
        <h1 className="mt-1 font-serif text-4xl md:text-3xl">{t.listTitle}</h1>
        <p className={`mt-3 text-ink/75 md:mt-1 md:text-sm${desktop && slot != null ? " md:hidden" : ""}`}>{tiles.length === 0 ? t.watchThenConfirm : t.listHelp}</p>

        <figure
          ref={incomingRef}
          className="sticky z-30 -mx-4 mt-6 bg-paper px-4 pb-2 pt-2 md:static md:mx-0 md:mt-3 md:px-0 md:pb-0"
          style={{ top: stickyTop }}
          data-testid="new-wave"
        >
          <figcaption className="mb-2 text-xs md:mb-1 uppercase tracking-wider text-ink/60">{t.newWave}</figcaption>
          <WaveClip
            className="block aspect-video max-h-[max(24svh,9rem)] w-full bg-ocean md:max-h-[min(30svh,20rem)]"
            controls
            stallWatchdog
            preload="auto"
            src={incomingSrc}
            visibleThreshold={0.5}
            onVisibleChange={incoming.onVisibleChange}
            onPlay={() => setWatchedNew(true)}
            onLoadedMetadata={(event) => {
              // Read it now: a React event's currentTarget is null inside a state updater that runs later.
              const seconds = event.currentTarget.duration;
              setLengths((prev) => ({ ...prev, incoming: seconds }));
            }}
            onTimeUpdate={incoming.onTimeUpdate}
            onPause={incoming.onBreak}
            onWaiting={incoming.onBreak}
            onSeeking={incoming.onBreak}
            onEmptied={incoming.onBreak}
          />
        </figure>
        {desktop ? panel : null}
      </div>

      <div className="contents md:block" data-testid="place-right">
        {tiles.length === 0 ? (
          <button className="mt-4 min-h-14 w-full bg-ocean px-4 py-3 text-paper disabled:opacity-40" type="button" onClick={() => choose(1)} disabled={pending || navigating}>
            {t.placeFirst}
          </button>
        ) : desktop ? (
          <StackFeed tiles={tiles} place={slot} onPick={choose} disabled={pending || navigating} locale={locale} />
        ) : (
          <ol className={`mt-6${desktop == null ? " md:hidden" : ""}`}>
            <li>
              <button className="min-h-11 w-full text-left text-sm text-ocean disabled:opacity-40" type="button" onClick={() => choose(1)} disabled={pending || navigating}>
                {t.placeAboveThis}
              </button>
            </li>
            {tiles.map((tile) => (
              <li key={tile.entryId} className="mt-2">
                <div className="flex items-center gap-3 border border-line bg-white px-2 py-2">
                  <span className="w-8 font-serif text-2xl">{tile.rank}</span>
                  {desktop === false ? (
                    <WaveClip className="h-12 w-20 bg-ocean object-cover" preload="metadata" src={tile.src} />
                  ) : (
                    <span className="relative inline-block h-12 w-20 bg-ocean" aria-hidden="true" />
                  )}
                </div>
                <button className="min-h-11 w-full text-left text-sm text-ocean disabled:opacity-40" type="button" onClick={() => choose(tile.rank + 1)} disabled={pending || navigating}>
                  {t.placeBelowThis}
                </button>
              </li>
            ))}
          </ol>
        )}
        {desktop ? null : panel}
      </div>
    </div>
  );
}
