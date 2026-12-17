"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { placeWaveState } from "@/app/actions/ballot";
import { skipConflict, undoDesktop } from "@/app/actions/desktop";
import {
  CREDIT_MODAL_EN,
  CREDIT_MODAL_PT,
  EMPTY_QUEUE_EN,
  EMPTY_QUEUE_PT,
  SUBMIT_UNLOCK_EN,
  SUBMIT_UNLOCK_PT,
  compareSlotLabel,
  placeOrdinal,
  type Locale,
} from "@/lib/desktop-ux";
import { PLACE_IDLE, type PlaceState } from "@/lib/place-confirm";
import { keepPtPath } from "@/lib/locale-path";
import { WaveClip } from "@/components/WaveClip";

export type QueueTile = { rank: number; entryId: string; src: string };

export function JudgeQueue({
  locale,
  mode,
  category = "",
  ballotId = "",
  incomingSrc = "",
  tiles = [],
  toward = 0,
  credits = 0,
  justPlaced = null,
  undoId = "",
  earned = false,
  intent = false,
}: {
  locale: Locale;
  mode: "list" | "empty";
  category?: string;
  ballotId?: string;
  incomingSrc?: string;
  tiles?: QueueTile[];
  toward?: number;
  credits?: number;
  justPlaced?: number | null;
  undoId?: string;
  earned?: boolean;
  intent?: boolean;
}) {
  const empty = locale === "pt" ? EMPTY_QUEUE_PT : EMPTY_QUEUE_EN;
  const modal = locale === "pt" ? CREDIT_MODAL_PT : CREDIT_MODAL_EN;
  const [slot, setSlot] = useState<number | null>(tiles.length === 0 ? 1 : null);
  const [watchedOnce, setWatchedOnce] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const emptyList = tiles.length === 0;
  const href = keepPtPath(`/judge/confirm?ballot=${encodeURIComponent(ballotId)}&place=${slot ?? ""}`, locale);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6" data-testid="judge-queue">
      {intent ? (
        <p className="mb-4 border border-[#d9dde0] bg-[#f7f8f4] px-4 py-3 text-sm" data-testid="submit-intent">
          {locale === "pt" ? SUBMIT_UNLOCK_PT : SUBMIT_UNLOCK_EN}
        </p>
      ) : null}
      {justPlaced != null ? (
        <p className="mb-4 flex items-center justify-between gap-3 bg-[#0b0d0e] px-4 py-3 text-white" data-testid="placed-toast" role="status">
          <span>✓ {locale === "pt" ? `Colocada em ${placeOrdinal(justPlaced, "pt")}` : `Placed ${placeOrdinal(justPlaced, "en")}`}</span>
          {undoId ? (
            <form action={undoDesktop}>
              <input type="hidden" name="ballotId" value={undoId} />
              <button type="submit" className="underline">
                {locale === "pt" ? "Desfazer" : "Undo"}
              </button>
            </form>
          ) : null}
        </p>
      ) : null}
      {earned ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4" data-testid="credit-modal">
          <div className="w-full max-w-md bg-white p-6">
            <h2 className="font-serif text-4xl">{modal.title}</h2>
            <p className="mt-4 text-lg">{modal.body}</p>
            <p className="mt-2 text-sm text-[#59636a]">
              {locale === "pt" ? `Enviar sua onda · ${credits} ${credits === 1 ? "envio" : "envios"}` : `Submit your wave · ${credits} ${credits === 1 ? "entry" : "entries"}`}
            </p>
            <Link href={keepPtPath("/enter", locale)} className="mt-6 flex min-h-12 items-center justify-center bg-[#c8ff3d] font-bold">
              {modal.primary}
            </Link>
            <Link href={keepPtPath("/judge", locale)} className="mt-3 flex min-h-12 items-center justify-center border">
              {modal.secondary}
            </Link>
          </div>
        </div>
      ) : null}
      {mode === "empty" ? (
        <div className="mx-auto max-w-xl py-16" data-testid="judge-empty">
          <h1 className="font-serif text-5xl">{empty.title}</h1>
          <p className="mt-4 text-lg text-[#59636a]">{empty.body}</p>
          <Link href={keepPtPath("/enter", locale)} className="mt-8 inline-flex min-h-12 items-center bg-[#c8ff3d] px-5 font-bold">
            {empty.primary}
          </Link>
          <p className="mt-4">
            <Link href={keepPtPath("/ranking", locale)} className="underline">
              {empty.rankings}
            </Link>
          </p>
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs uppercase tracking-wide text-[#59636a]" data-testid="judge-info">
            <span>{category}</span>
            <span>
              {toward} {locale === "pt" ? "de 3 para o próximo envio" : "of 3 for your next entry"}
            </span>
            <span>{locale === "pt" ? "Julgar até dom 23:59 (UTC−03)" : "Judge by Sun 23:59 (UTC−03)"}</span>
            <button type="button" className="underline" onClick={() => setReportOpen((open) => !open)} data-testid="judge-report">
              {locale === "pt" ? "⚑ Denunciar esta onda" : "⚑ Report this wave"}
            </button>
          </div>
          {reportOpen ? (
            <div className="mb-4 max-w-md border border-[#d9dde0] bg-white p-4 text-sm" data-testid="judge-report-menu">
              <form action={skipConflict}>
                <input type="hidden" name="ballotId" value={ballotId} />
                <button type="submit" className="min-h-11 text-left underline" data-testid="judge-conflict">
                  {locale === "pt" ? "Conheço esse surfista / conflito de interesse" : "I know this surfer / conflict of interest"}
                </button>
              </form>
              <p className="mt-2 text-[#59636a]">
                {locale === "pt" ? "Pula esta onda para você e traz a próxima. Sem punição." : "Skips this wave for you and brings the next one. No penalty."}
              </p>
            </div>
          ) : null}
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <WaveClip
                key={incomingSrc}
                src={incomingSrc}
                autoPlay
                muted
                loop={!emptyList}
                playsInline
                className="aspect-video w-full bg-black object-contain"
                data-testid="judge-incoming"
                onEnded={() => {
                  if (emptyList) setWatchedOnce(true);
                }}
              />
              {emptyList ? (
                <PlaceFirst locale={locale} ballotId={ballotId} ready={watchedOnce} earned={toward === 2} />
              ) : slot != null ? (
                <Link href={href} className="mt-4 flex min-h-12 items-center justify-center bg-[#c8ff3d] px-4 font-bold" data-testid="compare-confirm">
                  {compareSlotLabel(slot, tiles.length, locale)}
                </Link>
              ) : (
                <p className="mt-4 text-sm text-[#59636a]">{locale === "pt" ? "Escolha um lugar na lista." : "Choose a place in the list."}</p>
              )}
            </div>
            {emptyList ? null : (
            <ol className="space-y-2" data-testid="judge-list">
              <SlotButton locale={locale} place={1} active={slot === 1} onPick={() => setSlot(1)} />
              {tiles.map((tile) => (
                <li key={tile.entryId}>
                  <div
                    className={`flex items-center gap-3 border p-2 ${justPlaced === tile.rank ? "border-[#c8ff3d] bg-[#f3ffd4]" : "border-[#d9dde0]"}`}
                    data-just-placed={justPlaced === tile.rank ? "true" : undefined}
                  >
                    <WaveClip src={tile.src} muted playsInline manual className="h-16 w-28 object-cover" />
                    <span className="text-sm font-semibold">#{tile.rank}</span>
                    {justPlaced === tile.rank ? <span className="text-xs uppercase">{locale === "pt" ? "acabou de colocar" : "just placed"}</span> : null}
                  </div>
                  <SlotButton locale={locale} place={tile.rank + 1} active={slot === tile.rank + 1} onPick={() => setSlot(tile.rank + 1)} />
                </li>
              ))}
            </ol>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function SlotButton({ locale, place, active, onPick }: { locale: Locale; place: number; active: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      data-testid={`place-slot-${place}`}
      className={`my-1 min-h-10 w-full text-sm ${active ? "bg-[#c8ff3d] font-bold" : "bg-[#f4f5f2]"}`}
    >
      {locale === "pt" ? `+ Colocar aqui · #${place}` : `+ Place here · #${place}`}
    </button>
  );
}

function PlaceFirst({ locale, ballotId, ready, earned }: { locale: Locale; ballotId: string; ready: boolean; earned: boolean }) {
  const [state, action, pending] = useActionState(
    (previous: PlaceState, formData: FormData) => placeWaveState(previous, formData).catch((): PlaceState => ({ status: "error", code: "network" })),
    PLACE_IDLE,
  );
  useEffect(() => {
    if (state.status === "sealed" || state.status === "signin") window.location.assign(state.href);
  }, [state]);
  return (
    <form action={action} className="mt-4">
      <input type="hidden" name="ballotId" value={ballotId} />
      <input type="hidden" name="place" value="1" />
      <input type="hidden" name="desk" value="desktop" />
      {earned ? <input type="hidden" name="earned" value="1" /> : null}
      <button type="submit" className="min-h-12 w-full bg-[#c8ff3d] font-bold disabled:opacity-40" disabled={!ready || pending} data-testid="place-first">
        {locale === "pt" ? "Colocar como nº 1" : "Place as #1"}
      </button>
      {!ready ? (
        <p className="mt-2 text-sm text-[#59636a]">{locale === "pt" ? "Assista à primeira onda inteira uma vez." : "Watch the first wave in full once."}</p>
      ) : null}
    </form>
  );
}
