"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { saveRanking } from "@/app/actions/ballot";
import type { RankCard } from "@/lib/comparison";
import { copy } from "@/lib/i18n";
import type { Locale } from "@/lib/locale-path";

function SaveButton({ locale }: { locale: Locale }) {
  const { pending } = useFormStatus();
  const t = copy(locale);
  return (
    <button className="mt-6 min-h-14 w-full bg-ocean px-4 py-3 text-paper disabled:opacity-60 sm:w-auto" type="submit" disabled={pending}>
      {pending ? t.saving : t.saveRanking}
    </button>
  );
}

export function RankSet({
  ballotId,
  eventLine,
  cards,
  fresh,
  already,
  compared,
  locale = "en",
  videosHeld = false,
}: {
  ballotId: string;
  eventLine: string;
  cards: RankCard[];
  fresh: number;
  already: number;
  compared: number;
  locale?: Locale;
  videosHeld?: boolean;
}) {
  const t = copy(locale);
  const [order, setOrder] = useState(cards.map((card) => card.key));
  const [failed, setFailed] = useState<Record<string, "unavailable" | "private">>({});
  const [attempt, setAttempt] = useState<Record<string, number>>({});
  const byKey = new Map(cards.map((card) => [card.key, card]));

  function move(index: number, direction: -1 | 1) {
    const next = index + direction;
    if (next < 0 || next >= order.length) return;
    setOrder((current) => {
      const copy = [...current];
      const [item] = copy.splice(index, 1);
      copy.splice(next, 0, item!);
      return copy;
    });
  }

  return (
    <form action={saveRanking}>
      <p className="text-sm text-ink/70">{eventLine}</p>
      <h1 className="mt-1 font-serif text-4xl">{t.rankWaves}</h1>
      <p className="mt-3 max-w-2xl text-ink/75">
        {t.rankHelp}
        {fresh === 1 ? " 1 new wave." : ` ${fresh} new waves.`}
        {already > 0 ? ` ${already} you already ranked ${already === 1 ? "is" : "are"} in the list.` : ""}
        {compared > 0 ? " The other waves are here so you can compare. They are not yours to keep." : ""}
      </p>
      <input type="hidden" name="ballotId" value={ballotId} />
      <input type="hidden" name="order" value={order.join(",")} />
      <ol className="mt-6 grid gap-4 lg:grid-cols-2">
        {order.map((key, index) => {
          const card = byKey.get(key);
          if (!card) return null;
          return (
            <li key={key} className="border border-line bg-white">
              <div className="flex items-center justify-between gap-3 px-3 py-2">
                <p className="font-serif text-2xl">
                  #{index + 1} <span className="text-base text-ink/70">{card.label}</span>
                </p>
                <div className="flex gap-2">
                  <button
                    className="min-h-11 border border-line px-3 text-sm disabled:opacity-40"
                    type="button"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    {t.better}
                  </button>
                  <button
                    className="min-h-11 border border-line px-3 text-sm disabled:opacity-40"
                    type="button"
                    disabled={index === order.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    {t.worse}
                  </button>
                </div>
              </div>
              {videosHeld || failed[key] ? (
                <div className="mx-3 mb-3 border border-line bg-paper px-3 py-6 text-sm text-ink/70">
                  <p>{videosHeld || failed[key] === "unavailable" ? t.videoUnavailable : t.wavePrivate}</p>
                  {videosHeld ? null : (
                    <button
                      className="mt-3 border border-ocean px-3 py-2 text-ocean"
                      type="button"
                      onClick={() => {
                        setFailed((current) => {
                          const next = { ...current };
                          delete next[key];
                          return next;
                        });
                        setAttempt((current) => ({ ...current, [key]: (current[key] ?? 0) + 1 }));
                      }}
                    >
                      {t.tryAgain}
                    </button>
                  )}
                </div>
              ) : (
                <video
                  key={`${key}-${attempt[key] ?? 0}`}
                  className="aspect-video w-full bg-ocean"
                  controls
                  playsInline
                  preload="metadata"
                  src={card.src}
                  onError={() => setFailed((current) => ({ ...current, [key]: "private" }))}
                />
              )}
            </li>
          );
        })}
      </ol>
      {videosHeld ? null : <SaveButton locale={locale} />}
    </form>
  );
}
