"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { placeWaveState } from "@/app/actions/ballot";
import { skipConflict, undoDesktop } from "@/app/actions/desktop";
import { JudgeClip } from "@/components/desktop/JudgeClip";
import { WaveClip } from "@/components/WaveClip";
import {
  CREDIT_MODAL_EN,
  CREDIT_MODAL_PT,
  EMPTY_QUEUE_EN,
  EMPTY_QUEUE_PT,
  PLACED_TOAST_MS,
  SUBMIT_UNLOCK_EN,
  SUBMIT_UNLOCK_PT,
  compareSlotLabel,
  dutyLine,
  goesHereLabel,
  listCountLabel,
  pickPlaceLabel,
  placeHereHover,
  placedToast,
  type Locale,
} from "@/lib/desktop-ux";
import { PLACE_IDLE, type PlaceState } from "@/lib/place-confirm";
import { clock } from "@/lib/clip-play";
import { keepPtPath } from "@/lib/locale-path";
import "./judge-v3.css";

export type QueueTile = { rank: number; entryId: string; src: string; poster?: string };

export function JudgeQueue({
  locale,
  mode,
  category = "",
  ballotId = "",
  incomingSrc = "",
  incomingPoster,
  incomingEntryId = "",
  tiles = [],
  toward = 0,
  credits = 0,
  justPlaced = null,
  undoId = "",
  earned = false,
  intent = false,
  initialSlot = null,
  initialWatched = false,
  initialExpanded = null,
}: {
  locale: Locale;
  mode: "list" | "empty";
  category?: string;
  ballotId?: string;
  incomingSrc?: string;
  incomingPoster?: string;
  incomingEntryId?: string;
  tiles?: QueueTile[];
  toward?: number;
  credits?: number;
  justPlaced?: number | null;
  undoId?: string;
  earned?: boolean;
  intent?: boolean;
  /** Tests and screenshots. The live desk starts with no place picked. */
  initialSlot?: number | null;
  initialWatched?: boolean;
  /** Tests and screenshots. The live desk starts with every list preview collapsed. */
  initialExpanded?: string | null;
}) {
  const empty = locale === "pt" ? EMPTY_QUEUE_PT : EMPTY_QUEUE_EN;
  const modal = locale === "pt" ? CREDIT_MODAL_PT : CREDIT_MODAL_EN;
  const list = incomingEntryId ? tiles.filter((tile) => tile.entryId !== incomingEntryId) : tiles;
  const emptyList = list.length === 0;
  const [slot, setSlot] = useState<number | null>(initialSlot ?? (emptyList ? 1 : null));
  const [watchedOnce, setWatchedOnce] = useState(initialWatched);
  const [reportOpen, setReportOpen] = useState(false);
  const [playing, setPlaying] = useState<string | null>(initialExpanded);
  const [heroDur, setHeroDur] = useState(0);
  const [toastOn, setToastOn] = useState(justPlaced != null);
  const href = keepPtPath(`/judge/confirm?ballot=${encodeURIComponent(ballotId)}&place=${slot ?? ""}`, locale);
  const filled = Math.max(0, Math.min(3, toward));

  useEffect(() => {
    if (justPlaced == null) return;
    const id = window.setTimeout(() => setToastOn(false), PLACED_TOAST_MS);
    return () => window.clearTimeout(id);
  }, [justPlaced]);

  return (
    <div className="j3-desk" data-testid="judge-queue" data-screen="1">
      {earned ? (
        <div className="j3-modal" data-testid="credit-modal">
          <div className="card">
            <h2>{modal.title}</h2>
            <p className="mt-4 text-lg">{modal.body}</p>
            <p className="mt-2 text-sm text-[#59636a]">
              {locale === "pt" ? `Enviar sua onda · ${credits} ${credits === 1 ? "envio" : "envios"}` : `Submit your wave · ${credits} ${credits === 1 ? "entry" : "entries"}`}
            </p>
            <Link href={keepPtPath("/enter", locale)} className="j3-lime">
              {modal.primary}
            </Link>
            <Link href={keepPtPath("/judge", locale)} style={{ border: "1px solid #cdd2d5" }}>
              {modal.secondary}
            </Link>
          </div>
        </div>
      ) : null}
      {mode === "empty" ? (
        <div className="j3-empty" data-testid="judge-empty">
          <h1>{empty.title}</h1>
          <p>{empty.body}</p>
          <Link href={keepPtPath("/enter", locale)} className="j3-btn j3-lime j3-go">
            {empty.primary}
          </Link>
          <p>
            <Link href={keepPtPath("/ranking", locale)}>{empty.rankings}</Link>
          </p>
        </div>
      ) : (
        <>
          <div className="j3-sub" data-testid="judge-info">
            <span className="j3-chip">{category}</span>
            <span className="j3-seg">
              <i className={filled >= 1 ? "on" : ""} />
              <i className={filled >= 2 ? "on" : ""} />
              <i className={filled >= 3 ? "on" : ""} />
              &nbsp; {dutyLine(toward, locale)}
            </span>
            <span className="j3-sp" />
            <span className="j3-muted">{locale === "pt" ? "Julgar até dom 23:59 (UTC−03)" : "Judge by Sun 23:59 (UTC−03)"}</span>
            <button type="button" className="j3-flag" onClick={() => setReportOpen((open) => !open)} data-testid="judge-report">
              {locale === "pt" ? "⚑ Denunciar esta onda" : "⚑ Report this wave"}
            </button>
          </div>
          {intent ? (
            <p className="j3-intent" data-testid="submit-intent">
              {locale === "pt" ? SUBMIT_UNLOCK_PT : SUBMIT_UNLOCK_EN}
            </p>
          ) : null}
          {reportOpen ? (
            <div className="j3-report" data-testid="judge-report-menu">
              <form action={skipConflict}>
                <input type="hidden" name="ballotId" value={ballotId} />
                <button type="submit" data-testid="judge-conflict">
                  {locale === "pt" ? "Conheço esse surfista / conflito de interesse" : "I know this surfer / conflict of interest"}
                </button>
              </form>
              <p className="mt-2 text-[#59636a]">
                {locale === "pt" ? "Pula esta onda para você e traz a próxima. Sem punição." : "Skips this wave for you and brings the next one. No penalty."}
              </p>
            </div>
          ) : null}
          <div className="j3-grid">
            <div>
              <div className="j3-vidhead">
                <span className="j3-lbl">
                  {emptyList
                    ? locale === "pt"
                      ? "Onda nova"
                      : "New wave"
                    : locale === "pt"
                      ? "Onda nova · toca em loop"
                      : "New wave · plays on loop"}
                </span>
                <span className="j3-muted">{clock(heroDur)}</span>
              </div>
              <JudgeClip
                key={incomingSrc}
                src={incomingSrc}
                autoPlay
                loop={!emptyList}
                className="j3-hero"
                testId="judge-incoming"
                poster={incomingPoster}
                onDuration={setHeroDur}
                onWatched={() => {
                  if (emptyList) setWatchedOnce(true);
                }}
              />
              <div className="j3-pickrow">
                <div style={{ flex: 1 }}>
                  <div className="j3-ask">{locale === "pt" ? "Onde ela entra?" : "Where does it go?"}</div>
                  <div className="j3-asksub">
                    {emptyList
                      ? watchedOnce
                        ? locale === "pt"
                          ? "Esta onda entra como nº 1."
                          : "This wave becomes #1."
                        : locale === "pt"
                          ? "Assista à primeira onda inteira uma vez."
                          : "Watch the first wave in full once."
                      : locale === "pt"
                        ? "Ondas melhores em cima. Escolha um lugar na sua lista →"
                        : "Better waves on top. Pick a place in your list →"}
                  </div>
                </div>
                {emptyList ? (
                  <PlaceFirst locale={locale} ballotId={ballotId} ready={watchedOnce} earned={toward === 2} />
                ) : slot != null ? (
                  <Link href={href} className="j3-btn j3-lime j3-go" data-testid="compare-confirm">
                    {compareSlotLabel(slot, list.length, locale)}
                  </Link>
                ) : (
                  <button type="button" className="j3-btn j3-go" disabled data-testid="compare-confirm">
                    {pickPlaceLabel(locale)}
                  </button>
                )}
              </div>
            </div>
            <div className="j3-panel">
              <div className="j3-panelhead">
                <b>{locale === "pt" ? "Sua lista" : "Your list"}</b>
                <span className="j3-muted">{listCountLabel(list.length, locale)}</span>
              </div>
              <div className="j3-better">{locale === "pt" ? "▲ MELHOR" : "▲ BETTER"}</div>
              <div className="j3-scroll" data-testid="judge-list">
                {emptyList ? null : (
                  <>
                    <Gap
                      locale={locale}
                      place={1}
                      active={slot === 1}
                      lit={playing != null && list[0]?.entryId === playing}
                      onPick={() => setSlot(1)}
                    />
                    {list.map((tile, index) => (
                      <div key={tile.entryId}>
                        <Row
                          tile={tile}
                          locale={locale}
                          playing={playing === tile.entryId}
                          onToggle={() => setPlaying((current) => (current === tile.entryId ? null : tile.entryId))}
                        />
                        <Gap
                          locale={locale}
                          place={tile.rank + 1}
                          active={slot === tile.rank + 1}
                          lit={playing === tile.entryId || playing === list[index + 1]?.entryId}
                          onPick={() => setSlot(tile.rank + 1)}
                        />
                      </div>
                    ))}
                  </>
                )}
              </div>
              <div className="j3-fade" />
            </div>
          </div>
          {toastOn && justPlaced != null ? (
            <p className="j3-toast" data-testid="placed-toast" role="status">
              <span>{placedToast(justPlaced, locale)}</span>
              <span aria-hidden="true">·</span>
              {undoId ? (
                <form action={undoDesktop}>
                  <input type="hidden" name="ballotId" value={undoId} />
                  <button type="submit">{locale === "pt" ? "Desfazer" : "Undo"}</button>
                </form>
              ) : null}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

function Gap({
  locale,
  place,
  active,
  lit = false,
  onPick,
}: {
  locale: Locale;
  place: number;
  active: boolean;
  lit?: boolean;
  onPick: () => void;
}) {
  if (active) {
    return (
      <div className="j3-inswrap" data-testid="list-insert" data-place={place}>
        <div className="j3-ins">{goesHereLabel(place, locale)}</div>
      </div>
    );
  }
  return (
    <button
      type="button"
      className={`j3-gap${lit ? " show" : ""}`}
      data-testid={`place-slot-${place}`}
      aria-label={locale === "pt" ? `Colocar a onda nova aqui, vira #${place}` : `Place the new wave here, becomes #${place}`}
      onClick={onPick}
    >
      <span>{placeHereHover(locale)}</span>
    </button>
  );
}

function Row({
  tile,
  locale,
  playing,
  onToggle,
}: {
  tile: QueueTile;
  locale: Locale;
  playing: boolean;
  onToggle: () => void;
}) {
  const [dur, setDur] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const node = videoRef.current;
    if (!node) return;
    if (playing) node.play()?.catch(() => undefined);
    else node.pause();
  }, [playing]);
  return (
    <div className={`j3-row${playing ? " open" : ""}`} data-expanded={playing ? "1" : "0"}>
      <span className="j3-n">#{tile.rank}</span>
      <button
        type="button"
        className={`j3-th${playing ? " wide" : ""}`}
        onClick={onToggle}
        aria-expanded={playing}
        aria-label={
          playing
            ? locale === "pt"
              ? `Recolher a #${tile.rank}`
              : `Collapse #${tile.rank}`
            : locale === "pt"
              ? `Tocar a #${tile.rank}`
              : `Play #${tile.rank}`
        }
      >
        <WaveClip
          videoRef={videoRef}
          src={tile.src}
          manual={!playing}
          loop
          playsInline
          preload={playing ? "auto" : "metadata"}
          poster={tile.poster}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ transform: "none" }}
          onLoadedMetadata={(event) => setDur(event.currentTarget.duration)}
        />
        {playing ? null : <span className="j3-badge">▶</span>}
      </button>
      {playing ? (
        <button type="button" className="j3-collapse" onClick={onToggle} data-testid={`collapse-preview-${tile.rank}`}>
          {locale === "pt" ? "Recolher" : "Collapse"}
        </button>
      ) : (
        <>
          <span className="j3-dur">{clock(dur)}</span>
          <span className="j3-pl">{locale === "pt" ? "▶ ver" : "▶ preview"}</span>
        </>
      )}
    </div>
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
    <form action={action}>
      <input type="hidden" name="ballotId" value={ballotId} />
      <input type="hidden" name="place" value="1" />
      <input type="hidden" name="desk" value="desktop" />
      {earned ? <input type="hidden" name="earned" value="1" /> : null}
      <button type="submit" className={`j3-btn j3-go ${ready ? "j3-lime" : ""}`} disabled={!ready || pending} data-testid="place-first">
        {locale === "pt" ? "Colocar como nº 1" : "Place as #1"}
      </button>
    </form>
  );
}
