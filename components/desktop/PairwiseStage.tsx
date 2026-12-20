"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { placeWaveState } from "@/app/actions/ballot";
import { JudgeClip } from "@/components/desktop/JudgeClip";
import { WaveClip } from "@/components/WaveClip";
import {
  answerLabel,
  compareHeading,
  compareKeyAction,
  compareStep,
  comparableStack,
  confirmPlaceLabel,
  confirmStep,
  confirmSummary,
  confirmTitle,
  contextChips,
  deskPhase,
  disagreeCopy,
  frameCaption,
  leaveForLaterHref,
  leaveForLaterLabel,
  watchMark,
  type Answer,
  type Locale,
} from "@/lib/desktop-ux";
import { PLACE_IDLE, type PlaceState } from "@/lib/place-confirm";
import { pairsField } from "@/lib/pair-answers";
import "./judge-v3.css";

type Clip = { id: string; src: string; poster?: string };

/**
 * Screens 2–4. Both clips of a pair play together. Each one, including the new wave,
 * has to reach the end inside this pair before the answers light up. No round cap.
 * Videos are never mirrored.
 */
export function PairwiseStage({
  locale,
  category,
  ballotId,
  initialPlace,
  incoming,
  stack,
  earned,
  backHref,
  onBack,
  onPracticeDone,
  initialAnswers,
  initialWatched,
}: {
  locale: Locale;
  category: string;
  ballotId?: string;
  initialPlace: number;
  incoming: Clip;
  stack: Clip[];
  earned?: boolean;
  backHref?: string;
  onBack?: () => void;
  onPracticeDone?: (place: number) => void;
  initialAnswers?: Record<string, Answer>;
  initialWatched?: { neighbor: boolean; incoming: boolean };
}) {
  const goBack = onBack ?? (() => {
    if (backHref) window.location.assign(backHref);
  });
  const [place, setPlace] = useState(initialPlace);
  const [answers, setAnswers] = useState<Record<string, Answer>>(initialAnswers ?? {});
  const [watched, setWatched] = useState(initialWatched ?? { neighbor: false, incoming: false });
  const list = comparableStack(stack, incoming.id);
  const phase = deskPhase(list, place, answers, incoming.id);
  const pairKey = phase?.kind === "watch" ? `${phase.neighborId}:${phase.pair}` : "";
  const ready = watched.neighbor && watched.incoming;

  useEffect(() => {
    setWatched({ neighbor: false, incoming: false });
  }, [pairKey]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      const fullscreen = typeof document !== "undefined" && document.fullscreenElement != null;
      const action = compareKeyAction(event.key, ready, fullscreen);
      if (action === "exit") {
        document.exitFullscreen()?.catch(() => undefined);
        return;
      }
      if (!phase || phase.kind !== "watch") return;
      if (action === "neighbor" || action === "incoming") {
        event.preventDefault();
        setAnswers((current) => ({ ...current, [phase.neighborId]: action }));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, ready]);

  if (!phase) {
    return (
      <Shell locale={locale} category={category} step="" dots={0} dotTotal={0} onBack={goBack}>
        <p className="j3-foot">{locale === "pt" ? "Essa posição não existe." : "That place is not on the list."}</p>
      </Shell>
    );
  }

  if (phase.kind === "disagree") {
    const copy = disagreeCopy(phase, locale);
    return (
      <Shell locale={locale} category={category} step={confirmStep(category, locale)} dots={0} dotTotal={0} onBack={goBack} screen="disagree">
        <div className="j3-disagree" data-testid="pairwise-disagree">
          <h1>{copy.title}</h1>
          <p>{copy.body}</p>
          <button type="button" className="j3-btn j3-lime j3-go" onClick={() => setPlace(phase.implied)}>
            {copy.move}
          </button>
          <button type="button" className="j3-back" onClick={goBack}>
            {copy.back}
          </button>
        </div>
      </Shell>
    );
  }

  if (phase.kind === "confirm") {
    const above = place > 1 ? list[place - 2] : null;
    const below = place <= list.length ? list[place - 1] : null;
    if ((above && above.id === incoming.id) || (below && below.id === incoming.id)) {
      return (
        <Shell locale={locale} category={category} step="" dots={0} dotTotal={0} onBack={goBack}>
          <p className="j3-foot">{locale === "pt" ? "Essa posição não existe." : "That place is not on the list."}</p>
        </Shell>
      );
    }
    return (
      <Shell locale={locale} category={category} step={confirmStep(category, locale)} dots={2} dotTotal={2} doneLabel={locale === "pt" ? "Pronto" : "Done"} onBack={goBack} screen="4">
        <div className="j3-confirm" data-testid="pairwise-confirm">
          <div className="j3-title">{confirmTitle(place, locale)}</div>
          <div className="j3-sum">{confirmSummary(place, list.length, locale)}</div>
          <div className="j3-frames">
            {above ? <Still src={above.src} poster={above.poster} size="side" caption={frameCaption("above", place, locale)} /> : <span />}
            <Still src={incoming.src} poster={incoming.poster} size="midv" caption={frameCaption("new", place, locale)} />
            {below ? <Still src={below.src} poster={below.poster} size="side" caption={frameCaption("below", place, locale)} /> : <span />}
          </div>
          {onPracticeDone ? (
            <button type="button" className="j3-btn j3-lime j3-confirmbtn" onClick={() => onPracticeDone(place)}>
              {confirmPlaceLabel(place, locale)}
            </button>
          ) : (
            <ConfirmForm
              locale={locale}
              ballotId={ballotId ?? ""}
              place={place}
              earned={earned === true}
              label={confirmPlaceLabel(place, locale)}
              pairs={pairsField(list, place, answers)}
            />
          )}
          <div className="j3-again">
            <button
              type="button"
              onClick={() => {
                const next = { ...answers };
                if (above) delete next[above.id];
                if (below) delete next[below.id];
                setAnswers(next);
              }}
            >
              {locale === "pt" ? "Comparar de novo" : "Compare again"}
            </button>
            <span> · </span>
            <button type="button" onClick={goBack}>
              {locale === "pt" ? "Mudar minha escolha" : "Change my pick"}
            </button>
          </div>
        </div>
      </Shell>
    );
  }

  const neighbor = list.find((clip) => clip.id === phase.neighborId);
  if (!neighbor || neighbor.id === incoming.id || phase.neighborId === incoming.id) {
    return (
      <Shell locale={locale} category={category} step="" dots={0} dotTotal={0} onBack={goBack}>
        <p className="j3-foot">{locale === "pt" ? "Essa posição não existe." : "That place is not on the list."}</p>
      </Shell>
    );
  }
  const screen = phase.pair === 1 ? "2" : "3";
  const chips = contextChips(list.length, place, phase.neighborRank, locale);
  return (
    <Shell
      locale={locale}
      category={category}
      step={compareStep(phase.pair, phase.total, category, locale)}
      dots={phase.pair}
      dotTotal={phase.total}
      onBack={goBack}
      screen={screen}
      chips={chips}
    >
      <div className="j3-pair" data-testid="pairwise-watch" data-pair={phase.pair}>
        <div>
          <div className="j3-h">
            <b>{compareHeading(phase.slot, phase.neighborRank, locale)}</b>
            <span className={watched.neighbor ? "j3-ok" : "j3-wait"}>{watchMark(watched.neighbor, locale)}</span>
          </div>
          <JudgeClip
            key={`${pairKey}:neighbor`}
            src={neighbor?.src ?? ""}
            autoPlay
            loop
            fullscreen
            testId="compare-neighbor"
            poster={neighbor?.poster}
            onWatched={() => setWatched((current) => ({ ...current, neighbor: true }))}
          />
          <button
            type="button"
            className={`j3-ans ${ready ? "on" : "off"}`}
            disabled={!ready}
            data-testid="pairwise-neighbor-better"
            onClick={() => setAnswers((current) => ({ ...current, [phase.neighborId]: "neighbor" }))}
          >
            {answerLabel("neighbor", phase.neighborRank, ready, locale)}
          </button>
        </div>
        <div>
          <div className="j3-h">
            <b className="nw">{compareHeading("new", 0, locale)}</b>
            <span className={watched.incoming ? "j3-ok" : "j3-wait"}>{watchMark(watched.incoming, locale)}</span>
          </div>
          <JudgeClip
            key={`${pairKey}:incoming`}
            src={incoming.src}
            autoPlay
            loop
            fullscreen
            className="j3-newedge"
            testId="compare-incoming"
            poster={incoming.poster}
            onWatched={() => setWatched((current) => ({ ...current, incoming: true }))}
          />
          <button
            type="button"
            className={`j3-ans ${ready ? "on nw" : "off"}`}
            disabled={!ready}
            data-testid="pairwise-incoming-better"
            onClick={() => setAnswers((current) => ({ ...current, [phase.neighborId]: "incoming" }))}
          >
            {answerLabel("incoming", phase.neighborRank, ready, locale)}
          </button>
        </div>
      </div>
      <div className="j3-foot">
        {ready ? (
          locale === "pt" ? (
            <>
              As duas tocam juntas, mudas, em loop · clique num vídeo para ver sozinho, em tela cheia · <span className="j3-kbd">←</span> <span className="j3-kbd">→</span> responde
            </>
          ) : (
            <>
              Both play together, muted, on loop · click a video to watch it alone, full screen · <span className="j3-kbd">←</span> <span className="j3-kbd">→</span> answer
            </>
          )
        ) : locale === "pt" ? (
          "As respostas acendem quando as duas ondas tocaram até o fim pelo menos uma vez"
        ) : (
          "The answers light up when both waves have played to the end at least once"
        )}
      </div>
    </Shell>
  );
}

function Still({ src, poster, size, caption }: { src: string; poster?: string; size: "side" | "midv"; caption: string }) {
  return (
    <figure className={size}>
      <div className="j3-vid">
        <WaveClip
          src={src}
          poster={poster}
          manual
          loop={false}
          playsInline
          preload="metadata"
          className="absolute inset-0 h-full w-full object-cover"
          style={{ transform: "none" }}
        />
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function Shell({
  locale,
  step,
  dots,
  dotTotal,
  doneLabel,
  onBack,
  screen,
  chips,
  children,
}: {
  locale: Locale;
  category: string;
  step: string;
  dots: number;
  dotTotal: number;
  doneLabel?: string;
  onBack: () => void;
  screen?: string;
  chips?: { label: string; tone: "dim" | "lit" | "new" }[];
  children: ReactNode;
}) {
  return (
    <div className="j3-dark" data-testid="pairwise-stage" data-screen={screen}>
      <div className="j3-top">
        <div className="j3-exits">
          <button type="button" className="j3-back" onClick={onBack}>
            {locale === "pt" ? "× Voltar à minha lista" : "× Back to my list"}
          </button>
          <Link href={leaveForLaterHref(locale)} className="j3-leave" data-testid="leave-for-later">
            {leaveForLaterLabel(locale)}
          </Link>
        </div>
        <span className="j3-mid">{step}</span>
        <span className="j3-dots">
          {Array.from({ length: dotTotal }, (_, index) => (
            <i key={index} className={index < dots ? "on" : ""} />
          ))}
          {dotTotal > 0 ? <span>&nbsp; {doneLabel ?? `${Math.min(dots, dotTotal)} / ${dotTotal}`}</span> : null}
        </span>
      </div>
      {chips && chips.length > 0 ? (
        <div className="j3-ctx" data-testid="compare-context">
          {chips.map((chip) => (
            <span key={chip.label} className={chip.tone === "new" ? "nw" : chip.tone === "lit" ? "lit" : ""}>
              {chip.label}
            </span>
          ))}
        </div>
      ) : null}
      {children}
    </div>
  );
}

function ConfirmForm({
  locale,
  ballotId,
  place,
  earned,
  label,
  pairs,
}: {
  locale: Locale;
  ballotId: string;
  place: number;
  earned: boolean;
  label: string;
  pairs: string;
}) {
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
      <input type="hidden" name="place" value={place} />
      <input type="hidden" name="desk" value="desktop" />
      <input type="hidden" name="pairs" value={pairs} data-testid="pairs-field" />
      {earned ? <input type="hidden" name="earned" value="1" /> : null}
      <button type="submit" className="j3-btn j3-lime j3-confirmbtn" disabled={pending}>
        {label}
      </button>
      {state.status === "error" ? (
        <p className="j3-foot" role="alert">
          {locale === "pt" ? "Esse lugar não foi salvo. Assista às duas ondas até o fim e tente de novo." : "That place was not saved. Watch both waves to the end and try again."}
        </p>
      ) : null}
    </form>
  );
}
