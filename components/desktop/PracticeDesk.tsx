"use client";

import { useState } from "react";
import Link from "next/link";
import { finishPractice } from "@/app/actions/desktop";
import { PairwiseStage } from "@/components/desktop/PairwiseStage";
import { WaveClip } from "@/components/WaveClip";
import { compareSlotLabel, leaveForLaterHref, leaveForLaterLabel, practiceFeedback, SHOWCASE_SURFER, type Locale } from "@/lib/desktop-ux";
import type { PoolClip } from "@/lib/showcase-pool";
import { SignInPaths } from "@/components/SignInPaths";

/** One practice wave and two reference waves. Nothing here is a ranking or a credit. */
export function PracticeDesk({ locale, clips, signedIn = true }: { locale: Locale; clips: PoolClip[]; signedIn?: boolean }) {
  const [slot, setSlot] = useState<number | null>(null);
  const [comparing, setComparing] = useState(false);
  const [donePlace, setDonePlace] = useState<number | null>(null);
  const incoming = clips[0];
  const references = clips.slice(1, 3);
  const ready = Boolean(incoming) && references.length === 2;

  if (donePlace != null) {
    const copy = practiceFeedback(donePlace, locale);
    return (
      <main className="mx-auto max-w-xl px-6 py-20" data-testid="practice-feedback">
        <p className="font-serif text-4xl">{copy.title}</p>
        <p className="mt-4 text-xl">{copy.reference}</p>
        <p className="mt-4 text-lg text-[#59636a]">{copy.rest}</p>
        {signedIn ? (
          <form action={finishPractice} className="mt-8">
            <button type="submit" className="min-h-12 bg-[#c8ff3d] px-5 font-bold">
              {copy.start}
            </button>
          </form>
        ) : (
          <div className="mt-8" data-testid="practice-signin">
            <p className="text-xl font-semibold">
              {locale === "pt" ? "Isso foi treino. Entre para julgar de verdade." : "That was practice. Sign in to judge for real"}
            </p>
            <SignInPaths locale={locale} callbackUrl="/judge" />
          </div>
        )}
        <p className="mt-6">
          <Link href={leaveForLaterHref(locale)} className="text-[#3f6b00] underline" data-testid="leave-for-later">
            {leaveForLaterLabel(locale)}
          </Link>
        </p>
      </main>
    );
  }

  if (comparing && slot != null && ready && incoming) {
    return (
      <PairwiseStage
        locale={locale}
        category="POOL RIDE"
        initialPlace={slot}
        incoming={{ id: incoming.id, src: incoming.src }}
        stack={references.map((clip) => ({ id: clip.id, src: clip.src }))}
        onBack={() => setComparing(false)}
        onPracticeDone={setDonePlace}
      />
    );
  }

  return (
    <div data-testid="practice-desk">
      <header className="flex items-center justify-between gap-4 border-b border-[#d9dde0] px-4 py-3">
        <p className="font-serif text-sm tracking-wide">GLOBAL SURF RANKINGS</p>
        <p className="text-center text-xs font-semibold tracking-wide">
          {locale === "pt" ? "TREINO · SUA PRIMEIRA ONDA · NÃO CONTA" : "PRACTICE · YOUR FIRST WAVE · DOESN'T COUNT"}
        </p>
        <div className="flex items-center gap-3">
          <Link href={leaveForLaterHref(locale)} className="min-h-11 px-2 text-sm font-semibold text-[#3f6b00]" data-testid="leave-for-later">
            {leaveForLaterLabel(locale)}
          </Link>
          {signedIn ? (
            <form action={finishPractice}>
              <button type="submit" aria-label={locale === "pt" ? "Sair" : "Exit"} className="min-h-11 px-3 text-xl">
                ×
              </button>
            </form>
          ) : (
            <Link href={locale === "pt" ? "/pt" : "/"} aria-label={locale === "pt" ? "Sair" : "Exit"} className="min-h-11 px-3 text-xl">
              ×
            </Link>
          )}
        </div>
      </header>
      {!ready || !incoming ? (
        <div className="mx-auto max-w-xl px-6 py-16">
          <h1 className="font-serif text-4xl">{locale === "pt" ? "O treino ainda não tem três ondas." : "Practice does not have three waves yet."}</h1>
          <p className="mt-4 text-[#59636a]">
            {locale === "pt"
              ? "Quando houver três Pool Tube no servidor, o treino usa essas ondas, sem espelhar."
              : "When this server has three Pool Tube clips, practice uses them, never mirrored."}
          </p>
          {signedIn ? (
            <form action={finishPractice} className="mt-8">
              <button type="submit" className="min-h-12 bg-[#c8ff3d] px-5 font-bold">
                {locale === "pt" ? "Começar a julgar de verdade" : "Start judging for real"}
              </button>
            </form>
          ) : (
            <div className="mt-8" data-testid="practice-signin">
              <p className="text-xl font-semibold">
                {locale === "pt" ? "Isso foi treino. Entre para julgar de verdade." : "That was practice. Sign in to judge for real"}
              </p>
              <SignInPaths locale={locale} callbackUrl="/judge" />
            </div>
          )}
          <p className="mt-6">
            <Link href={leaveForLaterHref(locale)} className="text-[#3f6b00] underline" data-testid="leave-for-later">
              {leaveForLaterLabel(locale)}
            </Link>
          </p>
        </div>
      ) : (
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:grid-cols-2">
          <div>
            <WaveClip src={incoming.src} autoPlay muted loop playsInline className="aspect-video w-full bg-black object-contain" data-testid="practice-incoming" />
            <p className="mt-2 text-sm">{SHOWCASE_SURFER}</p>
            {slot != null ? (
              <button type="button" className="mt-4 min-h-12 w-full bg-[#c8ff3d] font-bold" onClick={() => setComparing(true)}>
                {compareSlotLabel(slot, references.length, locale)}
              </button>
            ) : (
              <p className="mt-4 text-sm text-[#59636a]">{locale === "pt" ? "Escolha um lugar na lista." : "Choose a place in the list."}</p>
            )}
          </div>
          <ol className="space-y-2">
            <Slot n={1} active={slot === 1} locale={locale} onPick={() => setSlot(1)} />
            {references.map((clip, index) => (
              <li key={clip.id}>
                <div className="block aspect-video w-full">
                  <WaveClip
                    src={clip.src.includes("#") ? clip.src : `${clip.src}#t=0.1`}
                    muted
                    playsInline
                    manual
                    controls
                    preload="metadata"
                    className="block aspect-video w-full"
                  />
                </div>
                <Slot n={index + 2} active={slot === index + 2} locale={locale} onPick={() => setSlot(index + 2)} />
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function Slot({ n, active, locale, onPick }: { n: number; active: boolean; locale: Locale; onPick: () => void }) {
  return (
    <button type="button" onClick={onPick} className={`my-1 min-h-10 w-full text-sm ${active ? "bg-[#c8ff3d] font-bold" : "bg-[#f4f5f2]"}`}>
      {locale === "pt" ? `+ Colocar aqui · #${n}` : `+ Place here · #${n}`}
    </button>
  );
}
