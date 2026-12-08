"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { WaveClip } from "@/components/WaveClip";
import type { Locale } from "@/lib/locale-path";
import { FEED_COPY, feedGaps, gapText } from "@/lib/stack-feed";

export type FeedTile = { rank: number; entryId: string; src: string };

/**
 * Desktop only (PlaceBoard renders it from md up). The judge's whole list, top to bottom,
 * one watchable clip per wave with its rank, and a "Place here" gap between every two waves,
 * above #1 and below the last. Picking a gap calls `onPick(place)`; the picked gap stays marked
 * until another one is picked.
 *
 * Network: every clip starts with no source and preload="none". A clip gets its source when it
 * comes near the screen, with preload="metadata", so only its first frame (the poster frame) is
 * fetched; the rest loads when the judge presses play. A list of 37 waves fetches only the few
 * clips on screen when it opens. Only one list clip plays at a time: playing one pauses the
 * one that was playing. The new wave on the left is not part of this list and is not paused.
 * List clips use `?browse=1`: browsing sets no watch cookie (app/judge/media/stack/[entryId]),
 * so playing any number of them never evicts the new wave's or the neighbours' cookies.
 */
export function StackFeed({
  tiles,
  place,
  onPick,
  disabled,
  locale,
}: {
  tiles: FeedTile[];
  place: number | null;
  onPick: (place: number) => void;
  disabled: boolean;
  locale: Locale;
}) {
  const c = FEED_COPY[locale === "pt" ? "pt" : "en"];
  const playingRef = useRef<HTMLVideoElement | null>(null);
  const onPlay = useCallback((node: HTMLVideoElement) => {
    const previous = playingRef.current;
    if (previous && previous !== node && !previous.paused) previous.pause();
    playingRef.current = node;
  }, []);
  const gaps = feedGaps(tiles.length);

  return (
    <section aria-label={c.yourList} data-testid="stack-feed">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-serif text-2xl">{c.yourList}</h2>
        <span className="text-sm text-ink/60">{c.waves(tiles.length)}</span>
      </div>
      <p className="mt-1 text-sm text-ink/70">{c.feedHelp}</p>
      <ol className="mt-3">
        {gaps.map((gap) => {
          const tile = tiles[gap - 1];
          return (
            <li key={`gap-${gap}`}>
              <PlaceGap
                gap={gap}
                stackLength={tiles.length}
                picked={place === gap}
                disabled={disabled}
                onPick={onPick}
                locale={locale}
              />
              {tile ? <FeedClip tile={tile} onPlay={onPlay} hint={c.playHint} /> : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function PlaceGap({
  gap,
  stackLength,
  picked,
  disabled,
  onPick,
  locale,
}: {
  gap: number;
  stackLength: number;
  picked: boolean;
  disabled: boolean;
  onPick: (place: number) => void;
  locale: Locale;
}) {
  const c = FEED_COPY[locale === "pt" ? "pt" : "en"];
  if (picked) {
    return (
      <div
        className="my-2 flex min-h-14 items-center gap-3 border-2 border-ocean bg-ocean px-4 py-3 text-paper"
        data-testid="feed-pick"
        data-place={gap}
        aria-current="true"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true" focusable="false">
          <path d="M4 12h16M14 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" />
        </svg>
        <span className="font-medium">{c.goesHere}</span>
        <span className="ml-auto text-sm text-paper/85">{gapText(locale, gap, stackLength)}</span>
      </div>
    );
  }
  return (
    <div className="group relative my-1 flex items-center" data-place-gap={gap}>
      <span className="h-px flex-1 bg-line" aria-hidden="true" />
      <button
        type="button"
        className="mx-2 inline-flex min-h-10 items-center gap-2 rounded-full border border-ocean/50 bg-paper px-4 text-sm text-ocean hover:bg-ocean hover:text-paper focus-visible:bg-ocean focus-visible:text-paper disabled:opacity-40"
        onClick={() => onPick(gap)}
        disabled={disabled}
        aria-label={c.placeHereAt(gap, stackLength)}
        data-testid="place-here"
        data-place={gap}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" focusable="false">
          <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2.2" />
        </svg>
        {c.placeHere}
      </button>
      <span className="h-px flex-1 bg-line" aria-hidden="true" />
    </div>
  );
}

function FeedClip({ tile, onPlay, hint }: { tile: FeedTile; onPlay: (node: HTMLVideoElement) => void; hint: string }) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const box = boxRef.current;
    if (!box || near) return;
    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px 0px 0px", threshold: 0.01 },
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, [near]);

  return (
    <div ref={boxRef} className="flex gap-3 border border-line bg-white p-2" data-testid="feed-tile" data-rank={tile.rank}>
      <span className="w-12 shrink-0 text-center font-serif text-3xl leading-tight">#{tile.rank}</span>
      <div className="min-w-0 flex-1">
        <WaveClip
          className="block aspect-video w-full bg-ocean"
          controls
          manual
          preload={near ? "metadata" : "none"}
          src={near ? `${tile.src}?browse=1#t=0.1` : undefined}
          title={hint}
          data-feed-clip={tile.rank}
          onPlay={(event) => onPlay(event.currentTarget)}
        />
      </div>
    </div>
  );
}
