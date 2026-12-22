"use client";

import { createContext, useActionState, useContext, useEffect, useRef, useState, type ReactNode } from "react";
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
  leaveForLaterHref,
  leaveForLaterLabel,
  listCountLabel,
  pickPlaceLabel,
  placeHereHover,
  placedToast,
  savedJudgmentsLine,
  type Locale,
} from "@/lib/desktop-ux";
import {
  PLACE_IDLE,
  SEALED_NAV_FALLBACK_MS,
  deskRecheckHref,
  placeErrorMessage,
  saveUnconfirmed,
  startSaveWatch,
  type PlaceState,
  type SaveStage,
} from "@/lib/place-confirm";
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
  oneLiner = "",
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
  oneLiner?: string;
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
  const leaveHref = leaveForLaterHref(locale);
  const leaveLabel = leaveForLaterLabel(locale);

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
          <p>
            <Link href={leaveHref} className="j3-leave" data-testid="leave-for-later">
              {leaveLabel}
            </Link>
          </p>
        </div>
      ) : (
        <>
          <div className="j3-sub" data-testid="judge-info">
            <span className="j3-chip">{category}</span>
            {oneLiner ? (
              <span className="j3-muted" data-testid="judge-modality-oneliner">
                {oneLiner}
              </span>
            ) : null}
            <span className="j3-seg">
              <i className={filled >= 1 ? "on" : ""} />
              <i className={filled >= 2 ? "on" : ""} />
              <i className={filled >= 3 ? "on" : ""} />
              &nbsp; {dutyLine(toward, locale)}
            </span>
            <span className="j3-sp" />
            <span className="j3-muted">{locale === "pt" ? "Julgar até dom 23:59 (UTC)" : "Judge by Sun 23:59 (UTC)"}</span>
            <Link href={leaveHref} className="j3-leave" data-testid="leave-for-later">
              {leaveLabel}
            </Link>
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
              <form action={skipConflict} className="mt-3">
                <input type="hidden" name="ballotId" value={ballotId} />
                <input type="hidden" name="reason" value="does-not-fit" />
                <button type="submit" data-testid="judge-does-not-fit">
                  {locale === "pt" ? "Não cabe nesta modalidade" : "Doesn't fit this modality"}
                </button>
              </form>
              <p className="mt-2 text-[#59636a]">
                {locale === "pt"
                  ? "A revisão humana tira a onda da modalidade. Se a semana ainda estiver aberta, o surfista pode enviar de novo na modalidade certa."
                  : "Human review takes the wave out of the modality. If the week is still open, the surfer can submit again in the right modality."}
              </p>
            </div>
          ) : null}
          <PlaceFirstShell locale={locale} ballotId={ballotId} ready={watchedOnce} earned={toward === 2} active={emptyList}>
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
                  <PlaceFirstControls />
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
                {emptyList ? (
                  <PlaceFirstCard />
                ) : (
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
          </PlaceFirstShell>
          {justPlaced != null ? (
            <div className="j3-placed" data-testid="placed-banner" role="status">
              <p className="j3-placed-copy" data-testid="placed-toast">
                <span>{placedToast(justPlaced, locale)}</span>
                <span aria-hidden="true"> · </span>
                <span data-testid="judgments-left">{savedJudgmentsLine(toward, locale)}</span>
              </p>
              {undoId && toastOn ? (
                <form action={undoDesktop}>
                  <input type="hidden" name="ballotId" value={undoId} />
                  <button type="submit">{locale === "pt" ? "Desfazer" : "Undo"}</button>
                </form>
              ) : null}
              <Link href={leaveHref} className="j3-leave" data-testid="leave-for-later-placed">
                {leaveLabel}
              </Link>
            </div>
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

const PLACE_FIRST_FORM = "place-first-form";

type PlaceFirstApi = {
  locale: Locale;
  ready: boolean;
  blocked: boolean;
  saving: boolean;
  label: string;
  cardLabel: string;
  status: string | null;
  unconfirmed: boolean;
  checkAgain: () => void;
};

const PlaceFirstCtx = createContext<PlaceFirstApi | null>(null);

function placeFirstIdleLabel(locale: Locale): string {
  return locale === "pt" ? "Colocar como nº 1" : "Place as #1";
}

function placeFirstSavingLabel(locale: Locale): string {
  return locale === "pt" ? "Salvando…" : "Saving…";
}

function placeFirstStillLabel(locale: Locale): string {
  return locale === "pt" ? "Ainda salvando…" : "Still saving…";
}

function placeFirstUnconfirmedLabel(locale: Locale): string {
  return locale === "pt" ? "Não foi possível confirmar o salvamento" : "Could not confirm the save";
}

function placeFirstCheckAgainLabel(locale: Locale): string {
  return locale === "pt" ? "Verificar de novo" : "Check again";
}

export function emptyListCardLabel(locale: Locale): string {
  return locale === "pt"
    ? "#1 — Sua lista está vazia. Esta onda vira nº 1."
    : "#1 — Your list is empty. This wave becomes #1.";
}

function PlaceFirstShell({
  locale,
  ballotId,
  ready,
  earned,
  active,
  children,
}: {
  locale: Locale;
  ballotId: string;
  ready: boolean;
  earned: boolean;
  active: boolean;
  children: ReactNode;
}) {
  const [state, action, pending] = useActionState(
    (previous: PlaceState, formData: FormData) => placeWaveState(previous, formData).catch((): PlaceState => ({ status: "error", code: "network" })),
    PLACE_IDLE,
  );
  const [saveStage, setSaveStage] = useState<SaveStage>("idle");
  useEffect(() => {
    if (!active || !pending) {
      setSaveStage("idle");
      return;
    }
    return startSaveWatch(setSaveStage);
  }, [active, pending]);
  const timedOut = pending && saveStage === "timeout";
  const stillSaving = pending && saveStage === "still";
  const navigating = state.status === "sealed" || state.status === "signin";
  const unconfirmed = !navigating && (timedOut || saveUnconfirmed(state));
  const saving = (pending && !timedOut) || navigating;

  useEffect(() => {
    if (state.status !== "sealed" && state.status !== "signin") return;
    window.location.assign(state.href);
    if (state.status !== "sealed") return;
    const timer = window.setTimeout(() => window.location.replace(state.href), SEALED_NAV_FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, [state]);

  if (!active) return children;

  const failure = navigating
    ? null
    : timedOut || saveUnconfirmed(state)
      ? placeFirstUnconfirmedLabel(locale)
      : state.status === "error" && !pending
        ? placeErrorMessage(state.code, locale)
        : stillSaving
          ? placeFirstStillLabel(locale)
          : saving
            ? placeFirstSavingLabel(locale)
            : null;
  const blocked = !ready || saving || unconfirmed;
  const api: PlaceFirstApi = {
    locale,
    ready,
    blocked,
    saving,
    label: saving ? placeFirstSavingLabel(locale) : placeFirstIdleLabel(locale),
    cardLabel: emptyListCardLabel(locale),
    status: failure,
    unconfirmed,
    checkAgain: () => window.location.assign(deskRecheckHref(locale, ballotId, 1)),
  };

  return (
    <PlaceFirstCtx.Provider value={api}>
      <form id={PLACE_FIRST_FORM} action={action}>
        <input type="hidden" name="ballotId" value={ballotId} />
        <input type="hidden" name="place" value="1" />
        <input type="hidden" name="desk" value="desktop" />
        {earned ? <input type="hidden" name="earned" value="1" /> : null}
      </form>
      {children}
    </PlaceFirstCtx.Provider>
  );
}

function PlaceFirstControls() {
  const api = useContext(PlaceFirstCtx);
  if (!api) return null;
  return (
    <div className="j3-placefirst">
      <button
        type="submit"
        form={PLACE_FIRST_FORM}
        className={`j3-btn j3-go ${api.ready && !api.blocked ? "j3-lime" : ""}`}
        disabled={api.blocked}
        data-testid="place-first"
      >
        {api.label}
      </button>
      <PlaceFirstStatus />
    </div>
  );
}

function PlaceFirstCard() {
  const api = useContext(PlaceFirstCtx);
  if (!api) return null;
  return (
    <button
      type="submit"
      form={PLACE_FIRST_FORM}
      className="j3-emptyfirst"
      disabled={api.blocked}
      data-testid="place-first-card"
    >
      {api.saving ? api.label : api.cardLabel}
    </button>
  );
}

function PlaceFirstStatus() {
  const api = useContext(PlaceFirstCtx);
  if (!api?.status) return null;
  return (
    <p className="j3-placestatus" data-testid="place-first-status" role={api.unconfirmed || api.status !== placeFirstSavingLabel(api.locale) ? "alert" : "status"}>
      {api.status}
      {api.unconfirmed ? (
        <button type="button" className="j3-btn j3-go" data-testid="place-first-check" onClick={api.checkAgain}>
          {placeFirstCheckAgainLabel(api.locale)}
        </button>
      ) : null}
    </p>
  );
}
