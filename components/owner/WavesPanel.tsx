import Link from "next/link";
import { MyWaveMedia } from "@/components/owner/MyWaveMedia";
import { WaveCheckLine } from "@/components/owner/WaveCheckLine";
import { myWaveCopy } from "@/lib/my-wave";
import { prisma } from "@/lib/db";
import { envelopeCaption } from "@/lib/envelope";
import { worldBoardHref } from "@/lib/board-link";
import { themeBySlug } from "@/lib/catalogue";
import { CATEGORY_LABEL } from "@/lib/category";
import { getSeasonRankings, pointsForAthlete, type getAthleteByUser } from "@/lib/data";
import { environmentLabel, formatPoints, publishedWavePoints, shownPlace } from "@/lib/format";
import { entryWeekLabel } from "@/lib/season-clock";
import { judgingHasClosed } from "@/lib/iso-week";
import { SUBMIT_MY_WAVE, hasEntryThisWeek, judgingCreditsForUser, judgingDutyLine, judgingHoldByEntry, judgingHoldHref, waveDutyCounter } from "@/lib/entry-hold";
import { creditLine } from "@/lib/judging-credits";
import { appNow } from "@/lib/qa-clock";
import { holdCopy, verdictQuorum } from "@/lib/receipt";
import { loadEmptyQueueKind } from "@/lib/empty-queue";
import { heldWithoutEligibleNote } from "@/lib/insert-list";
import { SEASON_POINTS_NOTE, SEASON_POINTS_NOTE_PT } from "@/lib/season-rank";
import { copy } from "@/lib/i18n";
import { ensureWeeklyQueue } from "@/lib/judge-queue";
import { keepPtPath, receiptHref, type Locale } from "@/lib/locale-path";
import { shownSubmissionNote, submissionStatus } from "@/lib/submission-check";
import { ethicsNotice } from "@/lib/ethics-alert";
import { WaveSpotEditor } from "@/components/owner/WaveSpotEditor";

export type OwnerAthlete = NonNullable<Awaited<ReturnType<typeof getAthleteByUser>>>;
export type OwnerSession = { user: { id: string; role?: string } };

/**
 * The owner's waves: duty counter, hold reason, receipt, desk note, and (Bruno 10/12 11:01–11:12, ordem 12/12 parte B)
 * each wave enveloped with its status, and download as soon as the envelope exists. Lives on /my-waves again, which undoes the
 * 09/12 10:25 unification into /athlete/<slug>. Only the signed-in owner gets this. Visitors never do.
 * `envelopes` maps entry id -> enveloped path (null when none is rendered yet).
 */
export async function WavesPanel({
  locale,
  session,
  athlete,
  envelopes,
}: {
  locale: Locale;
  session: OwnerSession;
  athlete: OwnerAthlete;
  envelopes: ReadonlyMap<string, string | null>;
}) {
  const points = pointsForAthlete(await getSeasonRankings(), athlete.id);
  const quorum = verdictQuorum();
  const t = copy(locale);
  const [judgingHolds, queue, credits] = await Promise.all([
    judgingHoldByEntry(prisma, session.user.id),
    ensureWeeklyQueue(session.user.id),
    judgingCreditsForUser(prisma, session.user.id, appNow()),
  ]);
  const hasWave = hasEntryThisWeek(athlete.entries);
  const emptyKind = queue.open > 0 ? "none" : await loadEmptyQueueKind(session.user.id);
  const count =
    athlete.entries.length === 0
      ? t.noWavesYet
      : athlete.entries.length === 1
        ? t.oneEntry
        : `${athlete.entries.length} ${t.entries}`;

  return (
    <section data-testid="owner-waves" className="pt-2">
      <h1 className="font-serif text-4xl" data-testid="my-waves-title">{t.myWaves}</h1>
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
                {/* Kai 12/12 16:02: on the My Waves card the waiting label reads "Awaiting judges" (PT: the status text already on this card).
                    shownPlace itself is unchanged, so public pages keep their own wording. */}
                {(() => {
                  const place = shownPlace(
                    {
                      place: entry.placement?.place ?? null,
                      points: publishedWavePoints(entry),
                    },
                    locale,
                  );
                  return place === shownPlace({ place: null, points: 0 }, locale) ? myWaveCopy(locale).status.awaiting : place;
                })()}
              </p>
            </div>
            <p className="mt-1 text-sm text-ink/70">
              {CATEGORY_LABEL[entry.category]} · {environmentLabel(entry.environment, locale)} ·{" "}
              {entryWeekLabel(entry.isoYear, entry.isoWeek, new Date(), undefined, locale)}
              {entry.spot ? ` · ${entry.spot}` : ""}
              {entry.spotTag ? ` · #${entry.spotTag}` : ""}
            </p>
            <WaveSpotEditor entryId={entry.id} spotTag={entry.spotTag ?? null} locale={locale} />
            <WaveCheckLine label={status.label} note={note} />
            {entry.ethicsAlert ? (
              <p className="mt-2 border border-gold px-3 py-2 text-sm" data-testid="ethics-alert">
                <strong>{ethicsNotice(locale).title}.</strong> {ethicsNotice(locale).body}
              </p>
            ) : null}
            <p className="mt-1 text-sm">
              {publishedWavePoints(entry) > 0 ? t.placementPublished : t.resultsMonday}{" "}
              <Link className="text-ocean" href={receiptHref(entry.id, locale)}>
                {t.receipt}
              </Link>
            </p>
            <MyWaveMedia
              locale={locale}
              entry={entry}
              slug={athlete.slug}
              title={`${athlete.displayName} · ${(locale === "pt" ? themeBySlug(entry.theme.slug)?.namePt : themeBySlug(entry.theme.slug)?.name) ?? entry.theme.name}`}
              caption={envelopeCaption({
                themeName: themeBySlug(entry.theme.slug)?.name ?? entry.theme.name,
                category: entry.category,
                sex: entry.sex,
                displayName: athlete.displayName,
                spot: entry.spot,
              })}
              envelopedPath={envelopes.get(entry.id) ?? null}
            />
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
                </Link>
              </p>
            ) : judging && !hold?.waived && judging.counter ? (
              <p className="mt-2 text-sm text-ink/80">{judging.counter}</p>
            ) : null}
            {judging?.label && queue.open === 0 ? (
              <p className="mt-2 text-sm text-ink/75" data-testid="held-wave-context">
                {heldWithoutEligibleNote(emptyKind, locale)}
              </p>
            ) : null}
            {judging?.countsFromMonday ? <p className="mt-2 text-sm text-ink/70">{t.countsFromMonday}</p> : null}
          </li>
          );
        })}
      </ul>
    </section>
  );
}

