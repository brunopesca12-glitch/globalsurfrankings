"use client";

import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { saveRanking } from "@/app/actions/ballot";
import { WaveClip } from "@/components/WaveClip";
import { rankDragStep, shiftRankKeys, type RankCard } from "@/lib/comparison";
import { copy } from "@/lib/i18n";
import type { Locale } from "@/lib/locale-path";

/** English labels from lib/judge-queue.ts: "Your #", "New wave", "Other wave". */
function rankLabel(label: string, locale: Locale): string {
  if (locale !== "pt") return label;
  const t = copy("pt");
  if (label.startsWith("Your #")) return t.yourPlaceNumber.replace("{place}", label.slice("Your #".length));
  if (label === "New wave") return t.newWave;
  if (label.startsWith("New wave ")) return `${t.newWave} ${label.slice("New wave ".length)}`;
  if (label === "Other wave") return t.otherWave;
  if (label.startsWith("Other wave ")) return `${t.otherWave} ${label.slice("Other wave ".length)}`;
  return label;
}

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
}: {
  ballotId: string;
  eventLine: string;
  cards: RankCard[];
  fresh: number;
  already: number;
  compared: number;
  locale?: Locale;
}) {
  const t = copy(locale);
  const [order, setOrder] = useState(cards.map((card) => card.key));
  const [failed, setFailed] = useState<Record<string, "unavailable" | "private">>({});
  const byKey = new Map(cards.map((card) => [card.key, card]));
  const drag = useRef<{ key: string; y: number } | null>(null);

  function shift(key: string, direction: -1 | 1) {
    setOrder((current) => shiftRankKeys(current, key, direction));
  }

  return (
    <form action={saveRanking}>
      <p className="text-sm text-ink/70">{eventLine}</p>
      <h1 className="mt-1 font-serif text-4xl">{t.rankWaves}</h1>
      <p className="mt-3 max-w-2xl text-ink/75">
        {t.rankHelp}{" "}
        {fresh === 1 ? t.newWaveOne : t.newWaveMany.replace("{n}", String(fresh))}
        {already > 0
          ? ` ${already === 1 ? t.alreadyRankedOne : t.alreadyRankedMany.replace("{n}", String(already))}`
          : ""}
        {compared > 0 ? ` ${t.otherWaves}` : ""}
      </p>
      <input type="hidden" name="ballotId" value={ballotId} />
      <input type="hidden" name="order" value={order.join(",")} />
      <ol className="mt-6 grid max-w-xl gap-4">
        {order.map((key, index) => {
          const card = byKey.get(key);
          if (!card) return null;
          return (
            <li
              key={key}
              className="border border-line bg-white touch-none"
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                if ((event.target as HTMLElement).closest("button, video, a")) return;
                event.preventDefault();
                event.currentTarget.setPointerCapture(event.pointerId);
                drag.current = { key, y: event.clientY };
              }}
              onPointerMove={(event) => {
                const current = drag.current;
                if (!current || current.key !== key) return;
                const step = rankDragStep(event.clientY - current.y);
                if (step === 0) return;
                shift(key, step);
                current.y = event.clientY;
              }}
              onPointerUp={() => {
                drag.current = null;
              }}
              onPointerCancel={() => {
                drag.current = null;
              }}
            >
              <div className="flex items-center justify-between gap-3 px-3 py-2">
                <p className="font-serif text-2xl">
                  #{index + 1} <span className="text-base text-ink/70">{rankLabel(card.label, locale)}</span>
                </p>
                <div className="flex gap-2">
                  <button
                    className="min-h-11 border border-line px-3 text-sm disabled:opacity-40"
                    type="button"
                    disabled={index === 0}
                    onClick={() => shift(key, -1)}
                  >
                    {t.better}
                  </button>
                  <button
                    className="min-h-11 border border-line px-3 text-sm disabled:opacity-40"
                    type="button"
                    disabled={index === order.length - 1}
                    onClick={() => shift(key, 1)}
                  >
                    {t.worse}
                  </button>
                </div>
              </div>
              {failed[key] ? (
                <p className="mx-3 mb-3 border border-line bg-paper px-3 py-6 text-sm text-ink/70">
                  {failed[key] === "unavailable" ? t.videoUnavailable : t.wavePrivate}
                </p>
              ) : (
                <WaveClip
                  className="aspect-video w-full bg-ocean"
                  controls
                  preload="metadata"
                  src={card.src}
                  onError={() => {
                    void fetch(card.src)
                      .then((response) => {
                        setFailed((current) => ({ ...current, [key]: response.status === 503 ? "unavailable" : "private" }));
                      })
                      .catch(() => setFailed((current) => ({ ...current, [key]: "private" })));
                  }}
                />
              )}
            </li>
          );
        })}
      </ol>
      <SaveButton locale={locale} />
    </form>
  );
}
