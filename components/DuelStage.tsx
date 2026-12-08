"use client";

import Link from "next/link";
import { useEffect, useReducer, useRef, useState } from "react";
import { useActionState } from "react";
import { answerGuestDuel, setVoteConfidence, voteCalibration, voteLive, voteSeat, type GuestAnswer } from "@/app/actions/feed";
import { flagPublished, type FlagState } from "@/app/actions/review";
import { SignOutButton } from "@/components/SignOutButton";
import { WaveClip } from "@/components/WaveClip";
import { judgingDutyLine } from "@/lib/entry-hold";
import type { EyeSnapshot } from "@/lib/eye-record";
import type { FeedCard, GuestDuel } from "@/lib/feed";
import { feedWatchToken } from "@/lib/duel-token";
import { copy } from "@/lib/i18n";
import { keepPtPath, type Locale } from "@/lib/locale-path";
import { floorMsForDurations } from "@/lib/watch-floor";

const feedShell = "relative flex min-h-[calc(100dvh-5rem)] flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))] text-ink md:pb-0";

/** A saved judgment stays on the next card for a few seconds, or until the surfer acts. */
export const JUDGMENT_NOTE_HOLD_MS = 5_000;

export type JudgmentNote = { text: string; seq: number };

export type JudgmentNoteEvent =
  | { type: "show"; text: string }
  | { type: "act" }
  | { type: "expire" }
  | { type: "card" };

/** Changing the card keeps the line and starts a fresh hold. An action or the timer clears it. */
export function reduceJudgmentNote(state: JudgmentNote | null, event: JudgmentNoteEvent): JudgmentNote | null {
  if (event.type === "show") return { text: event.text, seq: (state?.seq ?? 0) + 1 };
  if (event.type === "act" || event.type === "expire") return null;
  return state ? { text: state.text, seq: state.seq + 1 } : null;
}

type Side = "LEFT" | "RIGHT";

/** A looping clip does not fire `ended`. The last part of the timeline is the handoff. */
export function clipPlayedThrough(node: { duration: number; currentTime: number }): boolean {
  if (!Number.isFinite(node.duration) || node.duration <= 0) return false;
  if (!Number.isFinite(node.currentTime) || node.currentTime <= 0) return false;
  const lead = Math.min(0.3, node.duration / 2);
  return node.currentTime >= node.duration - lead;
}

function Clip({
  src,
  active,
  onDone,
  onFail,
  onLength,
}: {
  src: string;
  active: boolean;
  onDone: () => void;
  onFail: () => void;
  /** The clip's own length in seconds, once the player knows it. */
  onLength?: (seconds: number) => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const done = useRef(onDone);
  const fail = useRef(onFail);
  const handed = useRef(false);
  done.current = onDone;
  fail.current = onFail;

  useEffect(() => {
    handed.current = false;
  }, [active, src]);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.muted = true;
    if (!active) {
      node.pause();
      return;
    }
    node.currentTime = 0;
    const play = node.play();
    if (play) play.catch(() => undefined);
  }, [active, src]);

  function handOff(node?: { duration: number; currentTime: number }) {
    if (!active || handed.current) return;
    if (node && !clipPlayedThrough(node)) return;
    handed.current = true;
    done.current();
  }

  return (
    <WaveClip
      videoRef={ref}
      hold={!active}
      className={`absolute inset-0 h-full w-full bg-black object-contain ${active ? "z-10 opacity-100" : "pointer-events-none opacity-0"}`}
      src={src || undefined}
      controls={active}
      preload="auto"
      onEnded={() => handOff()}
      onLoadedMetadata={(event) => onLength?.(event.currentTarget.duration)}
      onTimeUpdate={(event) => handOff(event.currentTarget)}
      onError={() => {
        if (!active) return;
        fail.current();
        window.setTimeout(() => done.current(), 2800);
      }}
    />
  );
}

function VoteButtons({
  unlocked,
  busy,
  onPick,
  places = false,
  leftLabel,
  rightLabel,
}: {
  unlocked: boolean;
  busy: boolean;
  onPick: (side: Side) => void;
  places?: boolean;
  leftLabel?: string;
  rightLabel?: string;
}) {
  const higher = places ? "Wave" : "Wave";
  const left = leftLabel ?? `${higher} A`;
  const right = rightLabel ?? `${higher} B`;
  return (
    <div className="grid grid-cols-2 gap-2">
      {(["LEFT", "RIGHT"] as const).map((side) => (
        <button
          key={side}
          type="button"
          disabled={!unlocked || busy}
          onClick={() => onPick(side)}
          className="min-h-14 rounded-lg bg-[#c8ff3d] text-lg font-semibold text-[#0b0d0e] disabled:bg-[#d9dde0] disabled:text-[#59636a]"
        >
          {side === "LEFT" ? left : right}
        </button>
      ))}
    </div>
  );
}

function ReportWave({ ballotId, locale }: { ballotId: string; locale: Locale }) {
  const [state, action, pending] = useActionState(flagPublished, { error: null, sent: false } satisfies FlagState);
  const t = copy(locale);
  if (state.sent) return <p className="text-center text-xs text-[#3f6b00]">{t.sentForReview}</p>;
  return (
    <form action={action} className="text-center">
      <input type="hidden" name="ballotId" value={ballotId} />
      <input type="hidden" name="note" value="Seen this wave before" />
      {state.error ? <p className="mb-1 text-xs text-[#9f2d2d]">{state.error}</p> : null}
      <button className="text-xs tracking-wide text-[#59636a] underline-offset-4 hover:underline" type="submit" disabled={pending}>
        {t.seenBefore}
      </button>
    </form>
  );
}

function Chrome({
  eye,
  label,
  locale,
}: {
  eye: EyeSnapshot | null;
  label: string;
  locale: Locale;
}) {
  const t = copy(locale);
  return (
    <div className="flex items-center justify-between gap-3 px-4 pt-4 text-xs uppercase tracking-[0.18em] text-[#59636a]">
      <Link href="/lineup" className="min-h-11 text-[#3f6b00]">
        {t.lineupName}
      </Link>
      <p>{label}</p>
      <div className="flex items-center gap-3">
        <Link href="/eye" className="min-h-11 text-[#3f6b00]">
          {eye && (eye.score > 0 || eye.calibrations > 0 || eye.daily > 0) ? `${eye.level} · ${eye.score}` : locale === "pt" ? "Olho" : "Eye"}
        </Link>
        <SignOutButton label={t.signOut} callbackUrl={locale === "pt" ? "/pt" : "/"} className="uppercase tracking-[0.18em] text-[#59636a]" />
      </div>
    </div>
  );
}

export function JudgeFeed({
  initial,
  eye,
  quorum: _quorum = 7,
  locale = "en",
}: {
  initial: FeedCard;
  eye: EyeSnapshot | null;
  quorum?: number;
  locale?: Locale;
}) {
  const t = copy(locale);
  const [card, setCard] = useState(initial);
  const [showing, setShowing] = useState<"A" | "B">("A");
  const [seenA, setSeenA] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, dispatchNote] = useReducer(reduceJudgmentNote, null);
  const [score, setScore] = useState(eye);
  const [confidence, setConfidence] = useState<{ commitId: string; card: FeedCard } | null>(null);
  const [dwell, setDwell] = useState(false);
  const [failed, setFailed] = useState<"A" | "B" | null>(null);
  // Each clip's own length, from its player. The floor is the longest clip on the card (10 s until known).
  const [lengths, setLengths] = useState<{ A: number | null; B: number | null }>({ A: null, B: null });
  const shownAt = useRef(0);

  const token = feedWatchToken(card);
  const needsB = card.kind === "live" || card.kind === "calibration";
  const floorMs = floorMsForDurations(needsB ? [lengths.A, lengths.B] : [lengths.A]);

  useEffect(() => {
    setShowing("A");
    setSeenA(false);
    dispatchNote({ type: "card" });
    setDwell(false);
    setFailed(null);
    setLengths({ A: null, B: null });
    shownAt.current = Date.now();
  }, [token]);

  useEffect(() => {
    const wait = Math.max(0, shownAt.current + floorMs - Date.now());
    const timer = window.setTimeout(() => setDwell(true), wait);
    return () => window.clearTimeout(timer);
  }, [token, floorMs]);

  useEffect(() => {
    if (!note) return;
    const timer = window.setTimeout(() => dispatchNote({ type: "expire" }), JUDGMENT_NOTE_HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [note]);

  async function pick(side: Side) {
    if (busy) return;
    dispatchNote({ type: "act" });
    setBusy(true);
    try {
      if (card.kind === "live") {
        const result = await voteLive(card.ballotId, side === "LEFT" ? "left" : "right");
        if (!result.ok) {
          dispatchNote({ type: "show", text: result.closed ? t.weekClosed : t.notSaved });
          return;
        }
        if (result.eye) setScore(result.eye);
        if (result.commitId) setConfidence({ commitId: result.commitId, card: result.card });
        else {
          if (result.sealed) dispatchNote({ type: "show", text: t.inYourList });
          setCard(result.card);
        }
      } else if (card.kind === "calibration") {
        const result = await voteCalibration(card.duelId, side);
        if (!result.ok) {
          dispatchNote({ type: "show", text: t.notSaved });
          return;
        }
        dispatchNote({ type: "show", text: result.correct ? t.higher : t.other });
        if (result.eye) setScore(result.eye);
        window.setTimeout(() => setCard(result.card), 700);
      }
    } finally {
      setBusy(false);
    }
  }

  async function mark(value: "CONFIDENT" | "UNSURE") {
    if (!confidence || busy) return;
    dispatchNote({ type: "act" });
    setBusy(true);
    try {
      await setVoteConfidence(confidence.commitId, value);
      setCard(confidence.card);
      setConfidence(null);
    } finally {
      setBusy(false);
    }
  }

  async function seat() {
    if (card.kind !== "seat" || busy) return;
    dispatchNote({ type: "act" });
    setBusy(true);
    try {
      const result = await voteSeat(card.ballotId);
      if (!result.ok) {
        dispatchNote({ type: "show", text: result.closed ? t.weekClosed : t.notSaved });
        return;
      }
      if (result.eye) setScore(result.eye);
      dispatchNote({ type: "show", text: result.sealed ? t.firstPlaceSealed : t.notSaved });
      setCard(result.card);
    } finally {
      setBusy(false);
    }
  }

  if (card.kind === "idle") {
    const remaining = card.remaining ?? 0;
    const waived = card.waived === true;
    const hasWave = card.hasWave === true;
    const showDuty = waived || remaining > 0;
    const dutyLine = judgingDutyLine({ remaining, waived, hasWave }, locale);
    return (
      <section className="px-6 py-8 text-ink">
        {note ? (
          <p className="mb-6 max-w-sm font-serif text-2xl text-[#3f6b00]" role="status">
            {note.text}
          </p>
        ) : null}
        {showDuty ? null : (
          <p className="text-xs uppercase tracking-[0.22em] text-[#3f6b00]">{t.nothingAssigned}</p>
        )}
        <h1 className="mt-3 max-w-xl font-serif text-4xl leading-tight">{showDuty ? dutyLine : t.noWavesNow}</h1>
        {showDuty ? null : <p className="mt-4 max-w-sm text-sm text-[#59636a]">{dutyLine}</p>}
        {showDuty ? null : <p className="mt-4 max-w-sm text-[#59636a]">{t.quietBody}</p>}
        <div className="mt-8 flex w-full max-w-sm flex-col items-stretch gap-3">
          <Link
            href={keepPtPath("/my-waves", locale)}
            className="inline-flex min-h-12 items-center justify-center rounded-lg bg-[#c8ff3d] px-5 text-[#0b0d0e]"
          >
            {t.myWaves}
          </Link>
          <Link
            href={keepPtPath("/ranking", locale)}
            className="inline-flex min-h-12 items-center justify-center rounded-lg border border-[#d9dde0] px-5"
          >
            {t.rankings}
          </Link>
          <Link href={keepPtPath("/lineup", locale)} className="self-start text-sm text-[#3f6b00]">
            {t.openLineup}
          </Link>
        </div>
      </section>
    );
  }

  const leftSrc = card.kind === "seat" ? card.src : card.leftSrc;
  const rightSrc = card.kind === "live" || card.kind === "calibration" ? card.rightSrc : "";
  // The server opens a vote once the longest clip's full length has passed since the clips were served.
  const unlocked = dwell;

  return (
    <section className={feedShell}>
      <Chrome eye={score} label={card.kind === "calibration" ? t.eyeCheck : t.blind} locale={locale} />
      <div className="relative min-h-[52vh] flex-1 overflow-hidden rounded-[14px] bg-black text-white">
        <Clip
          src={leftSrc}
          active={showing === "A"}
          onFail={() => setFailed("A")}
          onLength={(seconds) => setLengths((prev) => ({ ...prev, A: seconds }))}
          onDone={() => {
            setSeenA(true);
            if (card.kind !== "seat") setShowing("B");
          }}
        />
        {rightSrc ? (
          <Clip
            src={rightSrc}
            active={showing === "B"}
            onFail={() => setFailed("B")}
            onLength={(seconds) => setLengths((prev) => ({ ...prev, B: seconds }))}
            onDone={() => undefined}
          />
        ) : null}
        {failed === showing ? (
          <p className="absolute inset-x-6 top-1/2 z-20 -translate-y-1/2 text-center text-sm text-[#f4efe6]" role="status">
            {t.videoUnavailable}
          </p>
        ) : null}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#07161c]/80 to-transparent" />
        {card.kind === "seat" ? null : <p className="pointer-events-none absolute left-4 top-4 font-serif text-6xl">{showing}</p>}
        {card.kind === "seat" ? null : (
          <p className="pointer-events-none absolute inset-x-0 bottom-4 text-center text-xs uppercase tracking-[0.22em] text-[#f4efe6]/80">
            {t.compare}
          </p>
        )}
      </div>
      <div className="space-y-2 px-3 pb-5 pt-3">
        {note ? (
          <p className="text-center font-serif text-2xl text-[#3f6b00]" role="status">
            {note.text}
          </p>
        ) : null}
        {!unlocked ? (
          <p className="text-center text-xs text-[#59636a]">
            {card.kind === "seat" ? t.watchWave : showing === "A" ? t.watchA : t.watchB}
          </p>
        ) : null}
        {confidence ? (
          <>
            <p className="text-center font-serif text-2xl">{t.sure}</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={busy} onClick={() => mark("CONFIDENT")} className="min-h-14 rounded-lg bg-[#c8ff3d] font-semibold text-[#0b0d0e]">
                {t.confident}
              </button>
              <button type="button" disabled={busy} onClick={() => mark("UNSURE")} className="min-h-14 rounded-lg border border-[#d9dde0]">
                {t.unsure}
              </button>
            </div>
          </>
        ) : card.kind === "seat" ? (
          <button type="button" disabled={!unlocked || busy} onClick={seat} className="min-h-14 w-full rounded-lg bg-[#c8ff3d] font-semibold text-[#0b0d0e] disabled:opacity-40">
            {t.saveComparison}
          </button>
        ) : (
          <VoteButtons unlocked={unlocked} busy={busy} onPick={pick} leftLabel={t.waveA} rightLabel={t.waveB} />
        )}
        {card.kind === "live" ? <ReportWave ballotId={card.ballotId} locale={locale} /> : null}
        {card.kind !== "seat" ? (
          <div className="flex justify-center gap-4 text-xs text-[#59636a]">
            <button type="button" onClick={() => setShowing("A")}>
              {t.replayA}
            </button>
            <button type="button" onClick={() => seenA && setShowing("B")}>
              {t.replayB}
            </button>
          </div>
        ) : null}
        <p className="text-center text-[11px] text-[#59636a]">
          {card.pending} {t.waiting}
        </p>
      </div>
    </section>
  );
}

export function GuestEye({ duels, locale = "en" }: { duels: GuestDuel[]; locale?: Locale }) {
  const t = copy(locale);
  const prefix = locale === "pt" ? "/pt" : "";
  const guestShell = "relative flex min-h-[70vh] flex-col text-ink";
  const [index, setIndex] = useState(0);
  const [showing, setShowing] = useState<"A" | "B">("A");
  const [seenA, setSeenA] = useState(false);
  const [seenB, setSeenB] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [result, setResult] = useState<GuestAnswer | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const duel = duels[index];

  useEffect(() => {
    setShowing("A");
    setSeenA(false);
    setSeenB(false);
  }, [index]);

  if (dismissed) return null;

  if (duels.length === 0) {
    return (
      <section className={`${guestShell} justify-end px-6 pb-16`}>
        <p className="text-xs uppercase tracking-[0.22em] text-[#3f6b00]">{t.tryEye}</p>
        <p className="mt-3 font-serif text-5xl leading-none">{t.keySet}</p>
        <p className="mt-4 max-w-sm text-[#59636a]">{t.guestQuiet}</p>
        <Link href={`${prefix}/sign-up`} className="mt-8 inline-flex min-h-12 w-fit items-center rounded-lg bg-[#c8ff3d] px-5 text-[#0b0d0e]">
          {t.signUp}
        </Link>
      </section>
    );
  }

  if (result?.done) {
    return (
      <section className={`${guestShell} justify-end px-6 pb-16`}>
        <p className="text-xs uppercase tracking-[0.22em] text-[#3f6b00]">{t.yourEye}</p>
        <p className="mt-3 font-serif text-6xl leading-none">{result.score}</p>
        <p className="mt-2 font-serif text-3xl text-[#3f6b00]">{result.level}</p>
        <p className="mt-4 max-w-sm text-[#59636a]">
          {t.duelsCounted.replace("{answered}", String(result.answered))} {result.score >= 70 ? t.higher : t.other} {t.signUpJudge}
        </p>
        <div className="mt-8 flex flex-col gap-3">
          <Link href={`${prefix}/sign-up`} className="inline-flex min-h-12 items-center justify-center rounded-lg bg-[#c8ff3d] px-5 text-[#0b0d0e]">
            {t.signUpJudge}
          </Link>
          <Link href={`${prefix}/sign-in`} className="text-center text-sm text-[#3f6b00]">
            {t.haveAccount}
          </Link>
          <button type="button" className="text-center text-sm text-[#59636a]" onClick={() => setDismissed(true)}>
            {t.seeRankings}
          </button>
        </div>
      </section>
    );
  }

  if (!duel) return null;
  const unlocked = seenA && seenB;

  async function pick(side: Side) {
    if (!duel || busy) return;
    setBusy(true);
    try {
      const answer = await answerGuestDuel(duel.id, side);
      if (!answer) return;
      setNote(answer.correct ? t.higher : t.other);
      setResult(answer);
      if (!answer.done) {
        window.setTimeout(() => {
          setIndex((current) => current + 1);
          setNote(null);
        }, 650);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={guestShell}>
      <div className="flex items-center justify-between px-4 pt-4 text-xs uppercase tracking-[0.18em]">
        <button type="button" className="min-h-11 text-[#3f6b00]" onClick={() => setDismissed(true)}>
          {t.rankings}
        </button>
        <span>
          {index + 1} / {duels.length}
        </span>
        <Link href={`${prefix}/sign-up`}>{t.signUp}</Link>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-[14px] bg-black text-white">
        <div className="absolute inset-0">
          <Clip src={duel.leftSrc} active={showing === "A"} onFail={() => undefined} onDone={() => { setSeenA(true); setShowing("B"); }} />
          <Clip src={duel.rightSrc} active={showing === "B"} onFail={() => undefined} onDone={() => setSeenB(true)} />
        </div>
        <p className="pointer-events-none absolute left-4 top-4 font-serif text-6xl">{showing}</p>
      </div>
      <div className="space-y-2 px-3 pb-6 pt-3">
        <p className="text-center font-serif text-2xl">{t.compare}</p>
        {note ? <p className="text-center text-sm text-[#3f6b00]">{note}</p> : null}
        {!unlocked ? <p className="text-center text-xs text-[#59636a]">{showing === "A" ? t.watchA : t.watchBShort}</p> : null}
        <VoteButtons unlocked={unlocked} busy={busy} onPick={pick} places leftLabel={t.waveA} rightLabel={t.waveB} />
      </div>
    </section>
  );
}
