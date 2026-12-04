import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { saveRanking, undoPlacement } from "@/app/actions/ballot";
import { FlagWave } from "@/components/FlagWave";
import { RankSet } from "@/components/RankSet";
import { WaveClip } from "@/components/WaveClip";
import { auth } from "@/lib/auth";
import { hasEntryThisWeek, judgingDutyLine } from "@/lib/entry-hold";
import { canReverseSeal, ensureWeeklyQueue, loadRankSession } from "@/lib/judge-queue";
import { appNow } from "@/lib/qa-clock";
import { prisma } from "@/lib/db";
import { judgeAccessSecret, minorQueueNotice, minorVideoUnavailableMessage } from "@/lib/judge-access-policy";
import { shownEdition, shownEvent } from "@/lib/edition-label";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = { title: "Place the wave" };

export default async function BallotPage({
  searchParams,
}: {
  searchParams: Promise<{ sealed?: string; error?: string; place?: string }>;
}) {
  const session = await auth();
  const locale = await getLocale();
  if (!session?.user) return redirectToSignIn(locale);
  const query = await searchParams;
  const t = copy(locale);
  const queue = await ensureWeeklyQueue(session.user.id);
  if (!queue.college) redirect("/judge");
  if (!queue.onboarded) redirect("/judge/welcome");
  const saveError =
    query.error === "closed" || query.error === "undo" || query.error === "week" || query.error === "1" ? (
      <p className="mb-4 border border-line bg-white px-3 py-3 text-base text-stamp" role="alert">
        {query.error === "closed"
          ? t.undoClosed
          : query.error === "undo"
            ? t.undoUsed
            : query.error === "week"
              ? t.weekClosed
              : t.notSaved}
      </p>
    ) : null;

  if (query.sealed === "1") {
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
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center px-5 py-16">
        <p className="text-xs uppercase tracking-[0.22em] text-gold">{t.placed}</p>
        <h1 className="mt-3 font-serif text-5xl">{t.placed}</h1>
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
            <Link href="/judge/ballot" className="min-h-12 bg-ocean px-5 py-3 text-center text-paper">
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

  const waves = await prisma.entry.findMany({
    where: { athlete: { userId: session.user.id } },
    select: { isoYear: true, isoWeek: true },
  });
  const hasWave = hasEntryThisWeek(waves);
  const dutyLine = judgingDutyLine({ remaining: queue.dutyRemaining, waived: queue.dutyWaived, hasWave }, locale);
  const showDuty = queue.dutyWaived || queue.dutyRemaining > 0;

  if (!queue.ballot) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        {saveError}
        <h1 className="font-serif text-5xl">{showDuty ? dutyLine : t.nothing}</h1>
        {showDuty ? null : <p className="mt-4 text-sm text-ink/70">{dutyLine}</p>}
        {showDuty ? null : <p className="mt-4 text-lg text-ink/75">{t.nothingBody}</p>}
        <Link href="/judge" className="mt-6 inline-block text-ocean">
          {t.back}
        </Link>
      </div>
    );
  }

  const ranking = await loadRankSession(session.user.id, queue.ballot.id);
  const only = ranking?.cards.length === 1 ? ranking.cards[0] : null;
  if (!ranking || ranking.cards.length < 2) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        {saveError}
        <h1 className="font-serif text-5xl">{only ? t.onlyOne : t.nothing}</h1>
        {only && minorQueueNotice(judgeAccessSecret(), ranking?.minorCount ?? 0) ? (
          <p className="mt-4 border border-line bg-white px-3 py-3 text-sm" role="status">
            {minorVideoUnavailableMessage(locale)}
          </p>
        ) : null}
        <p className="mt-4 text-lg text-ink/75">{only ? t.onlyBody : t.nothingBody}</p>
        {only ? (
          <form action={saveRanking} className="mt-8">
            <WaveClip className="aspect-video w-full bg-ocean" controls preload="auto" src={only.src} />
            <input type="hidden" name="ballotId" value={queue.ballot.id} />
            <input type="hidden" name="order" value={only.key} />
            <button className="mt-4 min-h-12 bg-ocean px-5 py-3 text-paper" type="submit">
              {t.saveComparison}
            </button>
          </form>
        ) : (
          <Link href="/judge" className="mt-6 inline-block text-ocean">
            {t.back}
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-5 md:py-10">
      {saveError}
      {minorQueueNotice(judgeAccessSecret(), ranking.minorCount) ? (
        <p className="mb-4 border border-line bg-white px-3 py-3 text-sm" role="status">
          {minorVideoUnavailableMessage(locale)}
        </p>
      ) : null}
      <p className="mb-4 text-sm text-ink/60">
        {queue.open === 1 ? t.leftOne : `${queue.open} ${t.leftMany}`}
      </p>
      <RankSet
        ballotId={queue.ballot.id}
        eventLine={`${t.judging} ${shownEvent(ranking.event, locale)} · ${shownEdition(ranking.edition, locale)}`}
        cards={ranking.cards}
        fresh={ranking.fresh}
        already={ranking.already}
        compared={ranking.compared}
        locale={locale}
      />
      <div className="mt-8 max-w-md border border-line bg-white px-4 py-4">
        <p className="mb-3 text-sm text-ink/70">
          {t.alreadyPosted}
        </p>
        <FlagWave ballotId={queue.ballot.id} locale={locale} />
      </div>
    </div>
  );
}
