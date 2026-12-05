"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { placeWaveState } from "@/app/actions/ballot";
import { RewatchSequence } from "@/components/RewatchSequence";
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
  secondsLeft,
  type PlaceState,
} from "@/lib/place-confirm";
import { WATCH_FLOOR_MS } from "@/lib/watch-floor";

export type StackTile = { rank: number; entryId: string; src: string };

/**
 * One new wave inserted into the judge's own list.
 * Choose a slot, rewatch the neighbors, then confirm.
 * Confirm shows a live "Watch X more s" until the 10 s floor has passed, and every
 * disabled state says why. The countdown starts when the clips were served or
 * started playing, not when the page mounted. A save loads the saved screen; a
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

  const incomingReadyAt = useRef<number | null>(null);
  const neighborReadyAt = useRef<Partial<Record<"above" | "below", number>>>({});
  const slotRef = useRef<number | null>(null);
  const [clipReadyAt, setClipReadyAt] = useState<number | null>(null);
  const [serverFloorFrom, setServerFloorFrom] = useState<number | null>(null);
  const [now, setNow] = useState<number>(0);
  const panelRef = useRef<HTMLFormElement | null>(null);
  const [state, formAction, pending] = useActionState(
    async (previous: PlaceState, formData: FormData): Promise<PlaceState> => {
      try {
        return await placeWaveState(previous, formData);
      } catch {
        return { status: "error", code: "network" };
      }
    },
    PLACE_IDLE,
  );
  const navigating = state.status === "sealed" || state.status === "signin";

  function neighborIdsFor(place: number): ("above" | "below")[] {
    const ids: ("above" | "below")[] = [];
    if (place > 1) ids.push("above");
    if (place <= tiles.length) ids.push("below");
    return ids;
  }

  function computeClipReady(place: number): number | null {
    const incoming = incomingReadyAt.current;
    const ids = neighborIdsFor(place);
    if (ids.length === 0) return incoming;
    if (incoming == null) return null;
    const times = ids.map((id) => neighborReadyAt.current[id]);
    if (times.some((at) => at == null)) return null;
    return Math.max(incoming, ...(times as number[]));
  }

  function noteIncomingReady() {
    if (incomingReadyAt.current == null) incomingReadyAt.current = Date.now();
    const place = slotRef.current;
    if (place != null) setClipReadyAt(computeClipReady(place));
  }

  function noteNeighborReady(id: string) {
    if (id !== "above" && id !== "below") return;
    if (neighborReadyAt.current[id] == null) neighborReadyAt.current[id] = Date.now();
    const place = slotRef.current;
    if (place != null) setClipReadyAt(computeClipReady(place));
  }

  useEffect(() => {
    setNow(Date.now());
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

  useEffect(() => {
    if (slot == null) return;
    panelRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [slot]);

  function choose(place: number) {
    slotRef.current = place;
    setSlot(place);
    setWatchedAbove(false);
    setWatchedBelow(false);
    neighborReadyAt.current = {};
    setClipReadyAt(computeClipReady(place));
    setNow(Date.now());
  }

  const floorFrom = alignedFloorFrom(clipReadyAt, serverFloorFrom);
  const left = secondsLeft(floorFrom, now);
  useEffect(() => {
    if (slot == null || left <= 0) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [slot, left]);

  const aboveTile = slot != null && slot > 1 ? tiles[slot - 2] : null;
  const belowTile = slot != null && slot <= tiles.length ? tiles[slot - 1] : null;
  const gate = confirmGate(
    {
      pending,
      navigating,
      watchedNew,
      needAbove: aboveTile != null,
      needBelow: belowTile != null,
      watchedAbove,
      watchedBelow,
      secondsLeft: left,
      confirmLabel: t.confirmPlace,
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
  const failure = state.status === "error" ? placeErrorMessage(state.code, locale) : null;

  return (
    <div className="mx-auto max-w-xl">
      <p className="text-sm text-ink/70" role="status">
        {counter}
      </p>
      <p className="mt-2 text-sm text-ink/70">{eventLine}</p>
      <h1 className="mt-1 font-serif text-4xl">{t.listTitle}</h1>
      <p className="mt-3 text-ink/75">{t.listHelp}</p>

      <figure className="mt-6">
        <figcaption className="mb-2 text-xs uppercase tracking-wider text-ink/60">{t.newWave}</figcaption>
        <WaveClip
          className="aspect-video w-full bg-ocean"
          controls
          preload="auto"
          src={incomingSrc}
          onPlay={() => setWatchedNew(true)}
          onLoadedData={noteIncomingReady}
          onPlaying={noteIncomingReady}
          onCanPlay={noteIncomingReady}
        />
      </figure>

      {tiles.length === 0 ? (
        <button className="mt-4 min-h-14 w-full bg-ocean px-4 py-3 text-paper" type="button" onClick={() => choose(1)}>
          {t.placeFirst}
        </button>
      ) : (
        <ol className="mt-6">
          <li>
            <button className="min-h-11 w-full text-left text-sm text-ocean" type="button" onClick={() => choose(1)}>
              {t.placeAboveThis}
            </button>
          </li>
          {tiles.map((tile) => (
            <li key={tile.entryId} className="mt-2">
              <div className="flex items-center gap-3 border border-line bg-white px-2 py-2">
                <span className="w-8 font-serif text-2xl">{tile.rank}</span>
                <WaveClip className="h-12 w-20 bg-ocean object-cover" preload="metadata" src={tile.src} />
              </div>
              <button className="min-h-11 w-full text-left text-sm text-ocean" type="button" onClick={() => choose(tile.rank + 1)}>
                {t.placeBelowThis}
              </button>
            </li>
          ))}
        </ol>
      )}

      {slot != null ? (
        <form action={formAction} ref={panelRef} className="mt-6 border border-line bg-white p-4">
          {failure ? (
            <p className="mb-4 border border-line bg-paper px-3 py-3 text-base text-stamp" role="alert">
              {failure}
            </p>
          ) : null}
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
            <p id="confirm-reason" className="mt-3 text-sm text-ink/70" aria-live="polite">
              {gate.reason}
            </p>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}
