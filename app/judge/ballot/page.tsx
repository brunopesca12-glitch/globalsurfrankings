import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { saveRanking, undoPlacement } from "@/app/actions/ballot";
import { FlagWave } from "@/components/FlagWave";
import { RankSet } from "@/components/RankSet";
import { auth } from "@/lib/auth";
import { ensureWeeklyQueue, loadRankSession } from "@/lib/judge-queue";
import { prisma } from "@/lib/db";
import { judgeAccessSecret, minorQueueNotice, minorVideoUnavailableMessage } from "@/lib/judge-access-policy";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { hrefForLocale } from "@/lib/locale-path";

export const metadata: Metadata = { title: "Place the wave" };

export default async function BallotPage({
  searchParams,
}: {
  searchParams: Promise<{ sealed?: string; error?: string; place?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/sign-in");
  const query = await searchParams;
  const locale = await getLocale();
  const t = copy(locale);
  const queue = await ensureWeeklyQueue(session.user.id);
  if (!queue.college) redirect("/judge");
  if (!queue.onboarded) redirect("/judge/welcome");

  if (query.sealed === "1") {
    const latest = await prisma.ballot.findFirst({
      where: { userId: session.user.id, status: "SEALED", place: { not: null } },
      orderBy: { sealedAt: "desc" },
      select: { id: true, place: true },
    });
    const place = latest?.place ?? Number(query.place);
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center px-5 py-16">
        <p className="text-xs uppercase tracking-[0.22em] text-gold">{t.placed}</p>
        <h1 className="mt-3 font-serif text-5xl">{t.placed}</h1>
        <p className="mt-4 text-lg text-ink/75">
          {Number.isInteger(place) ? `The last wave you moved is #${place}. ` : ""}
          That ranking is in your list.
        </p>
        <div className="mt-8 flex flex-col gap-3">
          {latest ? (
            <form action={undoPlacement}>
              <input type="hidden" name="ballotId" value={latest.id} />
              <button className="min-h-12 w-full border border-line" type="submit">
                {t.undo}
              </button>
            </form>
          ) : null}
          {queue.pending > 0 ? (
            <Link href={hrefForLocale("/judge/ballot", locale)} className="min-h-12 bg-ocean px-5 py-3 text-center text-paper">
              {t.nextWave}
            </Link>
          ) : (
            <Link href={hrefForLocale("/judge", locale)} className="min-h-12 bg-ocean px-5 py-3 text-center text-paper">
              {t.doneWeek}
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (!queue.ballot) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="font-serif text-5xl">{t.nothing}</h1>
        <p className="mt-4 text-lg text-ink/75">{t.nothingBody}</p>
        <Link href={hrefForLocale("/judge", locale)} className="mt-6 inline-block text-ocean">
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
        <h1 className="font-serif text-5xl">{only ? t.onlyOne : t.nothing}</h1>
        {only && minorQueueNotice(judgeAccessSecret(), ranking?.minorCount ?? 0) ? (
          <p className="mt-4 border border-line bg-white px-3 py-3 text-sm" role="status">
            {minorVideoUnavailableMessage(locale)}
          </p>
        ) : null}
        <p className="mt-4 text-lg text-ink/75">{only ? t.onlyBody : t.nothingBody}</p>
        {only && !minorQueueNotice(judgeAccessSecret(), ranking?.minorCount ?? 0) ? (
          <form action={saveRanking} className="mt-8">
            <input type="hidden" name="ballotId" value={queue.ballot.id} />
            <input type="hidden" name="order" value={only.key} />
            <button className="min-h-12 bg-ocean px-5 py-3 text-paper" type="submit">
              {t.saveComparison}
            </button>
          </form>
        ) : (
          <Link href={hrefForLocale("/judge", locale)} className="mt-6 inline-block text-ocean">
            {t.back}
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-5 md:py-10">
      {query.error === "1" ? <p className="mb-4 text-sm text-stamp">{t.notSaved}</p> : null}
      {minorQueueNotice(judgeAccessSecret(), ranking.minorCount) ? (
        <p className="mb-4 border border-line bg-white px-3 py-3 text-sm" role="status">
          {minorVideoUnavailableMessage(locale)}
        </p>
      ) : null}
      <p className="mb-4 text-sm text-ink/60">
        {queue.pending === 1 ? t.leftOne : `${queue.pending} ${t.leftMany}`}
      </p>
      <RankSet
        ballotId={queue.ballot.id}
        eventLine={`${t.judging} ${ranking.event} · ${ranking.edition}`}
        cards={ranking.cards}
        fresh={ranking.fresh}
        already={ranking.already}
        compared={ranking.compared}
        locale={locale}
        videosHeld={minorQueueNotice(judgeAccessSecret(), ranking.minorCount)}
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
