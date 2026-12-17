"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { placeWaveState } from "@/app/actions/ballot";
import {
  confirmPlaceLabel,
  deskPhase,
  disagreeCopy,
  placeOrdinal,
  type Answer,
  type Locale,
} from "@/lib/desktop-ux";
import { PLACE_IDLE, type PlaceState } from "@/lib/place-confirm";
import { WaveClip } from "@/components/WaveClip";

type Clip = { id: string; src: string };

/**
 * Full-screen pair comparison. Both waves of a pair play to the end before a choice.
 * Pair 2 watches the new wave again. Answers already given are reused. No round cap.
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
}) {
  const goBack = onBack ?? (() => {
    if (backHref) window.location.assign(backHref);
  });
  const [place, setPlace] = useState(initialPlace);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [showing, setShowing] = useState<"neighbor" | "incoming">("neighbor");
  const [watched, setWatched] = useState({ neighbor: false, incoming: false });
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const phase = deskPhase(stack, place, answers);
  const pairKey = phase?.kind === "watch" ? `${phase.neighborId}:${phase.pair}` : "";

  useEffect(() => {
    setWatched({ neighbor: false, incoming: false });
    setShowing("neighbor");
  }, [pairKey]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "ArrowLeft") setShowing("neighbor");
      if (event.key === "ArrowRight") setShowing("incoming");
      if (event.key === " ") {
        event.preventDefault();
        const node = videoRef.current;
        if (!node) return;
        node.currentTime = 0;
        node.play()?.catch(() => undefined);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!phase) {
    return (
        <Shell locale={locale} category={category} step="" onBack={goBack}>
        <p className="text-lg">{locale === "pt" ? "Essa posição não existe." : "That place is not on the list."}</p>
      </Shell>
    );
  }

  if (phase.kind === "disagree") {
    const copy = disagreeCopy(phase, locale);
    return (
        <Shell locale={locale} category={category} step="" onBack={goBack}>
        <div className="mx-auto max-w-xl px-6 py-16" data-testid="pairwise-disagree">
          <h1 className="font-serif text-4xl leading-tight">{copy.title}</h1>
          <p className="mt-6 text-lg text-white/80">{copy.body}</p>
          <button
            type="button"
            className="mt-10 min-h-12 w-full bg-[#c8ff3d] px-5 font-bold text-[#0b0d0e]"
            onClick={() => setPlace(phase.implied)}
          >
            {copy.move}
          </button>
          <button type="button" className="mt-4 min-h-12 w-full text-white/80" onClick={goBack}>
            {copy.back}
          </button>
        </div>
      </Shell>
    );
  }

  if (phase.kind === "confirm") {
    const above = place > 1 ? stack[place - 2] : null;
    const below = place <= stack.length ? stack[place - 1] : null;
    const frames = [
      above ? { src: above.src, label: `#${place - 1} · ${locale === "pt" ? "melhor" : "better"}`, highlight: false } : null,
      {
        src: incoming.src,
        label: `${locale === "pt" ? "Onda nova" : "New wave"} · ${placeOrdinal(place, locale)}`,
        highlight: true,
      },
      below
        ? {
            src: below.src,
            label: `#${place} · ${locale === "pt" ? "pior" : "worse"} → ${locale === "pt" ? "vira" : "becomes"} #${place + 1}`,
            highlight: false,
          }
        : null,
    ].filter((frame): frame is { src: string; label: string; highlight: boolean } => frame != null);
    return (
      <Shell locale={locale} category={category} step={locale === "pt" ? "Pronto" : "Done"} onBack={goBack}>
        <div className="mx-auto max-w-4xl px-6 py-10" data-testid="pairwise-confirm">
          <div className="grid gap-4 md:grid-cols-3">
            {frames.map((frame) => (
              <figure key={frame.label} className={frame.highlight ? "ring-4 ring-[#c8ff3d]" : ""}>
                <WaveClip src={frame.src} muted playsInline manual loop={false} className="aspect-video w-full object-cover" />
                <figcaption className="mt-2 text-sm">{frame.label}</figcaption>
              </figure>
            ))}
          </div>
          {onPracticeDone ? (
            <button
              type="button"
              className="mt-8 min-h-12 bg-[#c8ff3d] px-6 font-bold text-[#0b0d0e]"
              onClick={() => onPracticeDone(place)}
            >
              {confirmPlaceLabel(place, locale)}
            </button>
          ) : (
            <ConfirmForm locale={locale} ballotId={ballotId ?? ""} place={place} earned={earned === true} label={confirmPlaceLabel(place, locale)} />
          )}
          <div className="mt-4 flex gap-6 text-sm">
            <button
              type="button"
              className="underline"
              onClick={() => {
                const next = { ...answers };
                if (above) delete next[above.id];
                if (below) delete next[below.id];
                setAnswers(next);
              }}
            >
              {locale === "pt" ? "Comparar de novo" : "Compare again"}
            </button>
            <button type="button" className="underline" onClick={goBack}>
              {locale === "pt" ? "Mudar minha escolha" : "Change my pick"}
            </button>
          </div>
        </div>
      </Shell>
    );
  }

  const neighbor = stack.find((clip) => clip.id === phase.neighborId);
  const src = showing === "incoming" ? incoming.src : neighbor?.src ?? incoming.src;
  const ready = watched.neighbor && watched.incoming;
  const step = `${phase.pair} / ${phase.total}`;
  return (
    <Shell locale={locale} category={category} step={step} onBack={goBack}>
      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-6" data-testid="pairwise-watch">
        <WaveClip
          key={`${pairKey}:${showing}`}
          videoRef={videoRef}
          src={src}
          autoPlay
          muted
          loop={false}
          playsInline
          className="max-h-[70vh] w-full bg-black object-contain"
          data-testid="pairwise-video"
          onEnded={() => setWatched((current) => ({ ...current, [showing]: true }))}
        />
        <div className="flex gap-3">
          <button
            type="button"
            className={`min-h-12 flex-1 border px-3 ${showing === "neighbor" ? "border-[#c8ff3d]" : "border-white/20"}`}
            onClick={() => setShowing("neighbor")}
          >
            {watched.neighbor ? "✓ " : ""}
            {locale === "pt" ? `← #${phase.neighborRank} · a onda ao lado` : `← #${phase.neighborRank} · the wave ${phase.slot === "above" ? "above" : "below"}`}
          </button>
          <button
            type="button"
            className={`min-h-12 flex-1 border px-3 ${showing === "incoming" ? "border-[#c8ff3d]" : "border-white/20"}`}
            onClick={() => setShowing("incoming")}
          >
            {watched.incoming ? "✓ " : ""}
            {locale === "pt" ? "Onda nova →" : "New wave →"}
          </button>
        </div>
        {ready ? (
          <div className="grid gap-3 md:grid-cols-2">
            <button
              type="button"
              className="min-h-14 border border-white/30 px-4 font-semibold"
              data-testid="pairwise-neighbor-better"
              onClick={() => setAnswers((current) => ({ ...current, [phase.neighborId]: "neighbor" }))}
            >
              {`#${phase.neighborRank} ${locale === "pt" ? "é melhor" : "is better"}`}
            </button>
            <button
              type="button"
              className="min-h-14 bg-[#c8ff3d] px-4 font-bold text-[#0b0d0e]"
              data-testid="pairwise-incoming-better"
              onClick={() => setAnswers((current) => ({ ...current, [phase.neighborId]: "incoming" }))}
            >
              {locale === "pt" ? "A onda nova é melhor" : "The new wave is better"}
            </button>
          </div>
        ) : (
          <p className="min-h-14 text-center text-lg" data-testid="pairwise-locked">
            {locale === "pt" ? "Assista às duas para responder" : "Watch both to answer"}
          </p>
        )}
      </div>
    </Shell>
  );
}

function Shell({
  locale,
  category,
  step,
  onBack,
  children,
}: {
  locale: Locale;
  category: string;
  step: string;
  onBack: () => void;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#0b0d0e] text-white" data-testid="pairwise-stage">
      <header className="flex items-center justify-between gap-4 px-4 py-4 text-sm">
        <button type="button" className="min-h-11" onClick={onBack}>
          {locale === "pt" ? "← Voltar à minha lista" : "← Back to my list"}
        </button>
        <p className="text-center font-semibold tracking-wide">
          {locale === "pt" ? "CONFIRME SUA ESCOLHA" : "CONFIRM YOUR PICK"} · {category}
        </p>
        <p className="min-w-12 text-right">{step}</p>
      </header>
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
}: {
  locale: Locale;
  ballotId: string;
  place: number;
  earned: boolean;
  label: string;
}) {
  const [state, action, pending] = useActionState(
    (previous: PlaceState, formData: FormData) => placeWaveState(previous, formData).catch((): PlaceState => ({ status: "error", code: "network" })),
    PLACE_IDLE,
  );
  useEffect(() => {
    if (state.status === "sealed" || state.status === "signin") window.location.assign(state.href);
  }, [state]);
  return (
    <form action={action} className="mt-8">
      <input type="hidden" name="ballotId" value={ballotId} />
      <input type="hidden" name="place" value={place} />
      <input type="hidden" name="desk" value="desktop" />
      {earned ? <input type="hidden" name="earned" value="1" /> : null}
      <button type="submit" className="min-h-12 bg-[#c8ff3d] px-6 font-bold text-[#0b0d0e]" disabled={pending}>
        {label}
      </button>
      {state.status === "error" ? (
        <p className="mt-3 text-sm text-[#ffb4a8]" role="alert">
          {locale === "pt" ? "Esse lugar não foi salvo. Assista às duas ondas até o fim e tente de novo." : "That place was not saved. Watch both waves to the end and try again."}
        </p>
      ) : null}
    </form>
  );
}
