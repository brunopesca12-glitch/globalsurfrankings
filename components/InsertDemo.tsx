"use client";

import { useState } from "react";
import { RewatchSequence } from "@/components/RewatchSequence";
import { WaveClip } from "@/components/WaveClip";
import { insertionConfirmReady, listDutyCounter } from "@/lib/insert-list";
import { stackAfterInsert } from "@/lib/stack";
import { copy } from "@/lib/i18n";
import type { Locale } from "@/lib/locale-path";

/** The three stand-in clips already shipped for playback. No new footage. */
const DEFAULT_CLIPS = {
  ocean: "/demo-waves/ocean.mp4",
  sand: "/demo-waves/sand.mp4",
  foam: "/demo-waves/foam.mp4",
} as const;

type Wave = { id: keyof typeof DEFAULT_CLIPS };

const START: Wave[] = [{ id: "sand" }, { id: "foam" }];

/**
 * The home demo is the same act as judging: insert one wave into a vertical list, then the Art. 17 counter moves.
 * Playback of these short clips is the rewatch. Nothing is saved.
 */
export function InsertDemo({ locale = "en", clips }: { locale?: Locale; clips?: Record<keyof typeof DEFAULT_CLIPS, string> }) {
  const CLIPS: Record<keyof typeof DEFAULT_CLIPS, string> = clips ?? DEFAULT_CLIPS;
  const t = copy(locale);
  const [list, setList] = useState<Wave[]>(START);
  const [incoming, setIncoming] = useState<Wave | null>({ id: "ocean" });
  const [placed, setPlaced] = useState(0);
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
    incoming != null &&
    slot != null &&
    insertionConfirmReady({
      stackLength: list.length,
      place: slot,
      watchedNew,
      watchedAbove,
      watchedBelow,
    });

  function confirm() {
    if (!incoming || slot == null || !ready) return;
    const next = stackAfterInsert(
      list.map((wave) => wave.id),
      incoming.id,
      slot,
    );
    if (!next) return;
    const byId = new Map<string, Wave>([...list, incoming].map((wave) => [wave.id, wave]));
    setList(next.map((id) => byId.get(id)!));
    setIncoming(null);
    setSlot(null);
    setPlaced((count) => Math.min(3, count + 1));
  }

  const counter = listDutyCounter(3 - placed, true, locale);
  const above = incoming && slot != null && slot > 1 ? list[slot - 2] : null;
  const below = incoming && slot != null && slot <= list.length ? list[slot - 1] : null;

  return (
    <section className="mx-auto max-w-xl px-5 py-10">
      <p className="text-sm text-ink/70" role="status">
        {counter}
      </p>
      <h2 className="mt-2 font-serif text-3xl">{t.demoTitle}</h2>
      <p className="mt-3 text-ink/75">{t.demoHelp}</p>
      <p className="mt-2 text-xs uppercase tracking-wider text-ink/55">{t.demoExample}</p>

      {incoming ? (
        <figure className="mt-6">
          <figcaption className="mb-2 text-xs uppercase tracking-wider text-ink/60">{t.demoExample}</figcaption>
          <WaveClip
            className="aspect-video w-full bg-ocean"
            controls
            preload="auto"
            src={CLIPS[incoming.id]}
            onPlay={() => setWatchedNew(true)}
          />
        </figure>
      ) : null}

      <ol className="mt-6">
        {incoming ? (
          <li>
            <button className="min-h-11 w-full text-left text-sm text-ocean" type="button" onClick={() => choose(1)}>
              {t.placeAboveThis}
            </button>
          </li>
        ) : null}
        {list.map((wave, index) => (
          <li key={wave.id} className="mt-2">
            <div className="flex items-center gap-3 border border-line bg-white px-2 py-2">
              <span className="w-8 font-serif text-2xl">{index + 1}</span>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-ink/50">{t.demoExample}</p>
                <WaveClip className="h-12 w-20 bg-ocean object-cover" preload="metadata" src={CLIPS[wave.id]} />
              </div>
            </div>
            {incoming ? (
              <button className="min-h-11 w-full text-left text-sm text-ocean" type="button" onClick={() => choose(index + 2)}>
                {t.placeBelowThis}
              </button>
            ) : null}
          </li>
        ))}
      </ol>

      {incoming && slot != null ? (
        <div className="mt-6 border border-line bg-white p-4">
          <p className="font-serif text-2xl">{t.rewatchNeighbors}</p>
          <div className="mt-4">
            <RewatchSequence
              key={slot}
              clips={[
                ...(above ? [{ id: "above", src: CLIPS[above.id], label: t.waveAbove }] : []),
                ...(below ? [{ id: "below", src: CLIPS[below.id], label: t.waveBelow }] : []),
              ]}
              onPlayed={(id) => {
                if (id === "above") setWatchedAbove(true);
                if (id === "below") setWatchedBelow(true);
              }}
            />
          </div>
          <button className="mt-4 min-h-12 w-full bg-ocean text-paper disabled:opacity-40" type="button" disabled={!ready} onClick={confirm}>
            {t.confirmPlace}
          </button>
        </div>
      ) : null}
    </section>
  );
}
