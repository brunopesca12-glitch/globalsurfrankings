"use client";

import { useState } from "react";
import { placeWave } from "@/app/actions/ballot";
import { RewatchSequence } from "@/components/RewatchSequence";
import { WaveClip } from "@/components/WaveClip";
import { insertionConfirmReady } from "@/lib/insert-list";
import { copy } from "@/lib/i18n";
import type { Locale } from "@/lib/locale-path";

export type StackTile = { rank: number; entryId: string; src: string };

/**
 * One new wave inserted into the judge's own list.
 * Choose a slot, rewatch the neighbors, then confirm.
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

  function choose(place: number) {
    setSlot(place);
    setWatchedAbove(false);
    setWatchedBelow(false);
  }

  const ready =
    slot != null &&
    insertionConfirmReady({
      stackLength: tiles.length,
      place: slot,
      watchedNew,
      watchedAbove,
      watchedBelow,
    });
  const aboveTile = slot != null && slot > 1 ? tiles[slot - 2] : null;
  const belowTile = slot != null && slot <= tiles.length ? tiles[slot - 1] : null;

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
        <form action={placeWave} className="mt-6 border border-line bg-white p-4">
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
            />
          </div>
          <input type="hidden" name="ballotId" value={ballotId} />
          <input type="hidden" name="place" value={slot} />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button className="min-h-12 border border-line" type="button" onClick={() => setSlot(null)}>
              {t.cancelPlace}
            </button>
            <button className="min-h-12 bg-ocean text-paper disabled:opacity-40" type="submit" disabled={!ready}>
              {t.confirmPlace}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
