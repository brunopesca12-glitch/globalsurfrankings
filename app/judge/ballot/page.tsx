import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { undoPlacement } from "@/app/actions/ballot";
import { isUserCurrentlyBanned } from "@/lib/ban";
import { FlagWave } from "@/components/FlagWave";
import { JudgeIntro } from "@/components/JudgeIntro";
import { PlaceBoard } from "@/components/PlaceBoard";
import { auth } from "@/lib/auth";
import { ballotScreenDutyCounter, hasEntryThisWeek, judgingDutyLine, judgingHoldHref } from "@/lib/entry-hold";
import { waitingLine } from "@/lib/judge-waiting";
import { emptyQueueCopy, type EmptyQueueKind } from "@/lib/insert-list";
import { loadEmptyQueueKind } from "@/lib/empty-queue";
import { canReverseSeal, ensureWeeklyQueue, loadJudgeStack, loadRankSession, readWeeklyQueue, sealedAtPlace } from "@/lib/judge-queue";
import { judgeHomeRedirect, judgeSectionRedirect } from "@/lib/judge-home-redirect";
import { keepPtPath, type Locale } from "@/lib/locale-path";
import { COMPLETION_COPY, dutyJustCompleted, placeErrorMessage } from "@/lib/place-confirm";
import { appNow } from "@/lib/qa-clock";
import { prisma } from "@/lib/db";
import { judgeAccessSecret, minorQueueNotice, minorVideoUnavailableMessage } from "@/lib/judge-access-policy";
import { shownEdition, shownEvent } from "@/lib/edition-label";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export async function generateMetadata(): Promise<Metadata> {
  return { title: copy(await getLocale()).placeTheWave };
}

export default async function BallotPage({
  searchParams,
}: {
  searchParams: Promise<{ sealed?: string; error?: string; place?: string; recheck?: string }>;
}) {
  const session = await auth();
  const locale = await getLocale();
  if (!session?.user) return redirectToSignIn(locale);
  // Same fields /judge already reads. That page explains a closed or suspended
  // account; this screen only sends them there, with the /pt prefix kept.
  const account = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { bannedAt: true, bannedUntil: true, suspendedAt: true },
  });
  if (!account) return redirectToSignIn(locale);
  if (isUserCurrentlyBanned(account) || account.suspendedAt) redirect(judgingHoldHref(locale));
  const query = await searchParams;
  const t = copy(locale);
  // The saved screen (?sealed=1) follows a seal, so this week is already drawn: read the queue,
  // do not run the draw (it re-reads every ballot and entry and checks for new draws).
  const queue = query.sealed === "1" ? await readWeeklyQueue(session.user.id) : await ensureWeeklyQueue(session.user.id);
  if (!queue.college) redirect(judgeSectionRedirect(locale));
  const saveError =
    query.error === "closed" || query.error === "undo" || query.error === "week" || query.error === "watch" || query.error === "left" || query.error === "1" ? (
      <p className="mb-4 border border-line bg-white px-3 py-3 text-base text-stamp" role="alert">
        {query.error === "closed"
          ? t.undoClosed
          : query.error === "undo"
            ? t.undoUsed
            : query.error === "week"
              ? t.weekClosed
              : query.error === "watch"
                ? t.watchFloor
                : query.error === "left"
                  ? placeErrorMessage("left", locale)
                  : t.notSaved}
      </p>
    ) : null;

  const waves = await prisma.entry.findMany({
    where: { athlete: { userId: session.user.id } },
    select: { isoYear: true, isoWeek: true },
  });
  const hasWave = hasEntryThisWeek(waves);
  const counter = ballotScreenDutyCounter(
    judgingDutyLine({ remaining: queue.dutyRemaining, waived: queue.dutyWaived, hasWave, sealed: queue.sealed }, locale),
    queue.dutyRemaining,
    queue.dutyWaived,
  );

  // "Try again" after a save that never answered. The seal may have been recorded: if this
  // ballot is sealed at that place, show the saved screen. If not, it is still open and the
  // list below shows it again. Nothing is written here.
  const recorded =
    query.sealed !== "1" && query.recheck
      ? await sealedAtPlace(session.user.id, query.recheck, Number(query.place))
      : false;
  if (query.sealed === "1" || recorded) {
    const latest = await prisma.ballot.findFirst({
      where: { userId: session.user.id, status: "SEALED", place: { not: null } },
      orderBy: { sealedAt: "desc" },
      select: { id: true, place: true, reversalCount: true, sealedAt: true },
    });
    const place = latest?.place ?? Number(query.place);
    const undoOpen =
      latest != null &&
      canReverseSeal({
        reversalCount: latest.reversalCount,
        sealedAt: latest.sealedAt,
        now: appNow(),
      });
    const done = dutyJustCompleted({
      sealedThisWeek: queue.sealed,
      remaining: queue.dutyRemaining,
      waived: queue.dutyWaived,
      hasWave,
    });
    if (done) {
      const c = COMPLETION_COPY[locale];
      return (
        <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center px-5 py-16" data-testid="duty-complete">
          {counter ? (
            <p className="text-xs uppercase tracking-[0.22em] text-gold" role="status">
              {counter}
            </p>
          ) : null}
          <h1 className="mt-2 font-serif text-5xl">{hasWave ? c.waveTitle : c.judgeTitle}</h1>
          <p className="mt-4 text-lg text-ink/75">{hasWave ? c.waveBody : c.judgeBody}</p>
          <div className="mt-8 flex flex-col gap-3">
            {hasWave ? (
              <Link href={keepPtPath("/my-waves", locale)} className="min-h-12 bg-ocean px-5 py-3 text-center text-paper">
                {c.myWaves}
              </Link>
            ) : (
              <Link href={keepPtPath("/enter", locale)} className="min-h-12 bg-ocean px-5 py-3 text-center text-paper">
                {c.submit}
              </Link>
            )}
            {queue.open > 0 ? (
              <Link href={judgeHomeRedirect(locale)} className="min-h-12 border border-line px-5 py-3 text-center">
                {c.keepJudging}
              </Link>
            ) : null}
            {undoOpen && latest ? (
              <form action={undoPlacement}>
                <input type="hidden" name="ballotId" value={latest.id} />
                <button className="min-h-12 w-full border border-line" type="submit">
                  {t.undo}
                </button>
              </form>
            ) : null}
          </div>
        </div>
      );
    }
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center px-5 py-16">
        <h1 className="font-serif text-5xl">{t.placed}</h1>
        {counter ? (
          <p className="mt-4 text-lg text-ink/75" role="status">
            {counter}
          </p>
        ) : null}
        <p className="mt-4 text-lg text-ink/75">
          {Number.isInteger(place) ? `${t.lastMoved.replace("{place}", String(place))} ` : ""}
          {t.rankingInList}
        </p>
        <div className="mt-8 flex flex-col gap-3">
          {undoOpen && latest ? (
            <form action={undoPlacement}>
              <input type="hidden" name="ballotId" value={latest.id} />
              <button className="min-h-12 w-full border border-line" type="submit">
                {t.undo}
              </button>
            </form>
          ) : null}
          {queue.open > 0 ? (
            <Link href={judgeHomeRedirect(locale)} className="min-h-12 bg-ocean px-5 py-3 text-center text-paper">
              {t.nextWave}
            </Link>
          ) : (
            <Link href="/judge" className="min-h-12 bg-ocean px-5 py-3 text-center text-paper">
              {t.doneWeek}
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (!queue.ballot) {
    return <EmptyList saveError={saveError} counter={counter} locale={locale} kind={await loadEmptyQueueKind(session.user.id)} />;
  }

  const [ranking, stack] = await Promise.all([
    loadRankSession(session.user.id, queue.ballot.id),
    loadJudgeStack(session.user.id, queue.ballot.id),
  ]);
  if (!stack) {
    return <EmptyList saveError={saveError} counter={counter} locale={locale} kind={await loadEmptyQueueKind(session.user.id)} />;
  }

  // The ballot is on screen, so the intro has been seen. The first time only, show it as one line
  // above the ballot and mark onboarding done. A reload no longer shows it. A failed write must not
  // hide the ballot.
  const firstVisit = !queue.onboarded;
  if (firstVisit) {
    await prisma.user
      .updateMany({ where: { id: session.user.id, judgeOnboardedAt: null }, data: { judgeOnboardedAt: new Date() } })
      .catch(() => undefined);
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-5 md:py-10 lg:max-w-6xl">
      {firstVisit ? (
        <JudgeIntro
          text={`${t.compareTitle} ${t.namesHiddenMonday}`}
          gotIt={t.introGotIt}
          skip={t.skip}
          skipHref={keepPtPath("/judge/history", locale)}
        />
      ) : null}
      {saveError}
      {minorQueueNotice(judgeAccessSecret(), ranking?.minorCount ?? 0) ? (
        <p className="mb-4 border border-line bg-white px-3 py-3 text-sm" role="status">
          {minorVideoUnavailableMessage(locale)}
        </p>
      ) : null}
      <p className="mb-4 border-l-4 border-ink/70 bg-white px-3 py-2 text-sm text-ink/80" role="note" data-testid="judge-ties-warning">
        {t.tiesWarning}
      </p>
      <p className="mb-4 text-sm text-ink/60" data-testid="judge-waiting">
        {waitingLine(queue.open, locale)}
      </p>
      <PlaceBoard
        ballotId={queue.ballot.id}
        incomingSrc={`/judge/media/${queue.ballot.id}/drawn`}
        eventLine={`${t.judgingNow} ${shownEvent(stack.event, locale)} · ${shownEdition(stack.edition, locale)}`}
        tiles={stack.tiles.map((tile) => ({
          rank: tile.rank,
          entryId: tile.entryId,
          src: `/judge/media/stack/${tile.entryId}`,
        }))}
        counter={counter}
        locale={locale}
      />
      <div className="mt-8 max-w-md border border-line bg-white px-4 py-4">
        <p className="mb-3 text-sm text-ink/70">{t.alreadyPosted}</p>
        <FlagWave ballotId={queue.ballot.id} locale={locale} />
      </div>
    </div>
  );
}

function EmptyList({
  saveError,
  counter,
  locale,
  kind,
}: {
  saveError: ReactNode;
  counter: string;
  locale: Locale;
  kind: EmptyQueueKind;
}) {
  const empty = emptyQueueCopy(locale, kind);
  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      {saveError}
      {counter ? <p role="status">{counter}</p> : null}
      <h1 className="mt-3 font-serif text-5xl">{empty.title}</h1>
      <p className="mt-4 text-lg text-ink/80">{empty.why}</p>
      <p className="mt-4 text-lg text-ink/80">{empty.when}</p>
      <Link href={keepPtPath("/enter", locale)} className="mt-8 inline-flex min-h-12 items-center bg-ocean px-5 py-3 text-paper">
        {empty.action}
      </Link>
    </div>
  );
}
