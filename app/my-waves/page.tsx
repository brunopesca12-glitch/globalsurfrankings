import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { worldBoardHref } from "@/lib/board-link";
import { themeBySlug } from "@/lib/catalogue";
import { CATEGORY_LABEL } from "@/lib/category";
import { getAthleteByUser, getSeasonRankings, pointsForAthlete } from "@/lib/data";
import { environmentLabel, formatPoints, publishedWavePoints, shownPlace } from "@/lib/format";
import { entryWeekLabel } from "@/lib/season-clock";
import { judgingHasClosed } from "@/lib/iso-week";
import { SUBMIT_MY_WAVE, hasEntryThisWeek, judgingCreditsForUser, judgingDutyLine, judgingHoldByEntry, judgingHoldHref, waveDutyCounter } from "@/lib/entry-hold";
import { creditLine } from "@/lib/judging-credits";
import { appNow } from "@/lib/qa-clock";
import { holdCopy, verdictQuorum } from "@/lib/receipt";
import { SEASON_POINTS_NOTE, SEASON_POINTS_NOTE_PT } from "@/lib/season-rank";
import { copy } from "@/lib/i18n";
import { ensureWeeklyQueue } from "@/lib/judge-queue";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { shownSubmissionNote, submissionStatus } from "@/lib/submission-check";

export const metadata: Metadata = { title: "My waves" };

export default async function MyEntriesPage() {
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user) return redirectToSignIn(locale);
  const account = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountStatus: true },
  });
  if (!account) return redirectToSignIn(locale);
  if (account.accountStatus === "PENDING_GUARDIAN") redirect(keepPtPath("/guardian", locale));
  const athlete = await getAthleteByUser(session.user.id);
  if (!athlete) redirect(keepPtPath("/profile", locale));

  const points = pointsForAthlete(await getSeasonRankings(), athlete.id);
  const quorum = verdictQuorum();
  const t = copy(locale);
  const [judgingHolds, queue, credits] = await Promise.all([
    judgingHoldByEntry(prisma, session.user.id),
    ensureWeeklyQueue(session.user.id),
    judgingCreditsForUser(prisma, session.user.id, appNow()),
  ]);
  const hasWave = hasEntryThisWeek(athlete.entries);
  const count =
    athlete.entries.length === 0
      ? t.noWavesYet
      : athlete.entries.length === 1
        ? t.oneEntry
        : `${athlete.entries.length} ${t.entries}`;

  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="font-serif text-5xl">{t.myWaves}</h1>
      <p className="mt-3 text-sm text-ink/70">{count}</p>
      <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
        {[[t.seasonPoints, formatPoints(points)]].map(([label, value]) => (
          <div key={label} className="border border-line bg-white px-3 py-3">
            <dt className="text-xs uppercase tracking-wider text-ink/55">{label}</dt>
            <dd className="mt-1 font-serif text-2xl">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-ink/60">{locale === "pt" ? SEASON_POINTS_NOTE_PT : SEASON_POINTS_NOTE}</p>
      <p className="mt-3 text-sm">
        {judgingDutyLine({ remaining: queue.dutyRemaining, waived: queue.dutyWaived, hasWave, sealed: queue.sealed, entries: athlete.entries, now: appNow() }, locale)}
      </p>
      <p className="mt-2 text-sm" data-testid="credit-balance">
        {creditLine(credits, locale)}
      </p>
      <p className="mt-3">
        <Link href={keepPtPath("/enter", locale)} className="text-ocean">
          {hasWave ? t.enter : SUBMIT_MY_WAVE[locale]}
        </Link>
        {queue.open > 0 ? (
          <Link href="/judge/ballot" className="ml-4 text-ocean">
            {t.judgeNow}
          </Link>
        ) : null}
      </p>
      <ul className="mt-8 space-y-3">
        {athlete.entries.map((entry) => {
          const status = submissionStatus(entry, locale);
          const note = shownSubmissionNote(status.note, session.user.role === "ADMIN");
          const hold = judgingHolds.get(entry.id);
          const judging = hold
            ? waveDutyCounter({
                isoYear: entry.isoYear,
                isoWeek: entry.isoWeek,
                remaining: hold.remaining,
                waived: hold.waived,
                hasWave: hasWave || judgingHasClosed(entry.isoYear, entry.isoWeek, appNow()),
                locale,
                now: appNow(),
              })
            : null;
          return (
          <li key={entry.id} className="border border-line bg-white px-4 py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg">
                <Link
                  href={worldBoardHref(entry.theme.slug, entry.category, athlete.sex)}
                  className="hover:text-ocean"
                >
                  {(locale === "pt" ? themeBySlug(entry.theme.slug)?.namePt : themeBySlug(entry.theme.slug)?.name) ?? entry.theme.name}
                </Link>
              </h2>
              <p className={publishedWavePoints(entry) > 0 ? "font-serif text-3xl" : "text-sm text-ink/60"}>
                {shownPlace(
                  {
                    place: entry.placement?.place ?? null,
                    points: publishedWavePoints(entry),
                  },
                  locale,
                )}
              </p>
            </div>
            <p className="mt-1 text-sm text-ink/70">
              {CATEGORY_LABEL[entry.category]} · {environmentLabel(entry.environment, locale)} ·{" "}
              {entryWeekLabel(entry.isoYear, entry.isoWeek, new Date(), undefined, locale)}
              {entry.spot ? ` · ${entry.spot}` : ""}
            </p>
            <p className="mt-2 text-sm">
              <span className="border border-line px-2 py-0.5 text-xs uppercase tracking-wider text-ink/70">
                {status.label}
              </span>
              {note ? <span className="ml-2 text-ink/70">{note}</span> : null}
            </p>
            <p className="mt-1 text-sm">
              {publishedWavePoints(entry) > 0 ? t.placementPublished : t.resultsMonday}{" "}
              <Link className="text-ocean" href={`/videos/${entry.id}/receipt`}>
                {t.receipt}
              </Link>
            </p>
            {holdCopy(entry.holdReason, quorum, locale) ? (
              <p className="mt-2 text-sm text-ink/75">{holdCopy(entry.holdReason, quorum, locale)}</p>
            ) : null}
            {judging?.label ? (
              <p className="mt-3">
                <Link
                  href={judgingHoldHref(locale)}
                  className="inline-flex min-h-11 items-center gap-2 bg-ocean px-4 py-2 text-sm text-paper"
                >
                  <span>{judging.label}</span>
                  <span>{judging.counter}</span>
                </Link>
              </p>
            ) : judging && !hold?.waived && judging.counter ? (
              <p className="mt-2 text-sm text-ink/80">{judging.counter}</p>
            ) : null}
            {judging?.countsFromMonday ? <p className="mt-2 text-sm text-ink/70">{t.countsFromMonday}</p> : null}
          </li>
          );
        })}
      </ul>
    </div>
  );
}

