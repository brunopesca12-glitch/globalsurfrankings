import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { themeBySlug } from "@/lib/catalogue";
import { prisma } from "@/lib/db";
import { publishedWavePoints, shownPlace } from "@/lib/format";
import { ordinalMedian } from "@/lib/median";
import { athleteAccess, pageRobots, surfaceIsOpen } from "@/lib/minor-privacy";
import {
  duelAgreements,
  finalLine,
  holdCopy,
  isOutlier,
  quorumCount,
  receiptHmacSecret,
  verdictQuorum,
  agreementCopy,
  waveAgreement,
} from "@/lib/receipt";
import { canonicalFromCommit } from "@/lib/vote-commit";
import { publicJudgeLabel } from "@/lib/public-log/judge-name";
import { openingJudgeBirthDate } from "@/lib/public-log/openings";
import { openedJudgeByUser } from "@/lib/public-log/opened-label";
import { appNow } from "@/lib/qa-clock";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { receiptCopy } from "@/lib/receipt-copy";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const [entry, locale] = await Promise.all([loadReceipt((await params).id), getLocale()]);
  const hidden = !entry || !surfaceIsOpen(receiptAccess(entry), "receipt");
  const t = receiptCopy(locale);
  return { title: hidden ? t.titlePrivate : t.titleReceipt, robots: pageRobots(hidden) };
}

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [entry, locale] = await Promise.all([loadReceipt(id), getLocale()]);
  if (!entry || !surfaceIsOpen(receiptAccess(entry), "receipt")) notFound();

  const session = await auth();
  const owner = session?.user?.id === entry.athlete.userId || session?.user?.role === "ADMIN";
  const ranked = entry.status === "PLACED" && entry.placement != null;
  const showName = ranked || owner;
  const quorum = verdictQuorum();
  const title = themeBySlug(entry.theme.slug)?.name ?? entry.theme.name;

  const weeks = uniqueWeeks(entry.voteCommits);
  const [ballots, roots] = await Promise.all([
    prisma.ballot.findMany({
      where: { entryId: id, status: "SEALED", place: { not: null } },
      select: { userId: true, place: true },
    }),
    weeks.length === 0
      ? Promise.resolve([])
      : prisma.weekRoot.findMany({
          where: { OR: weeks.map((week) => ({ isoYear: week.isoYear, isoWeek: week.isoWeek })) },
        }),
  ]);

  const placed = ballots.filter((ballot) => ballot.userId !== entry.athlete.userId);
  const placeByUser = new Map(placed.map((ballot) => [ballot.userId, ballot.place]));
  const places = placed.map((ballot) => ballot.place).filter((place): place is number => place != null);
  const median = ordinalMedian(places);
  const judges = new Map<string, { name: string; place: number | null; outlier: boolean }>();
  // Art. 16: sealed during the week, opened at close under the judge's name. A judge under 18 is opened
  // under a stable code. Labels show only once the wave is ranked; before that the receipt shows that a
  // ballot was cast and nothing about who cast it. Season 1 has no public eye score.
  const commitUserIds = [...new Set(entry.voteCommits.flatMap((commit) => (commit.userId ? [commit.userId] : [])))];
  const judgeNames = new Map<string, string>();
  if (ranked && commitUserIds.length > 0) {
    const [users, opened] = await Promise.all([
      prisma.user.findMany({
        where: { id: { in: commitUserIds } },
        select: {
          id: true,
          name: true,
          signedUpMinor: true,
          birthDate: true,
          birthDateEnc: true,
          athlete: { select: { slug: true, birthDate: true, birthDateEnc: true } },
        },
      }),
      openedJudgeByUser(commitUserIds),
    ]);
    const now = appNow();
    const secret = receiptHmacSecret();
    for (const user of users) {
      judgeNames.set(
        user.id,
        opened.get(user.id) ??
          publicJudgeLabel({
            userId: user.id,
            slug: user.athlete?.slug ?? null,
            name: user.name,
            birthDate: openingJudgeBirthDate({
              athleteBirthEnc: user.athlete?.birthDateEnc,
              userBirthEnc: user.birthDateEnc,
              athleteBirth: user.athlete?.birthDate,
              userBirth: user.birthDate,
            }),
            signedUpMinor: user.signedUpMinor,
            on: now,
            secret,
          }),
      );
    }
  }
  const t = receiptCopy(locale);
  const nameOf = (commit: { userId: string | null }) =>
    !ranked ? t.sealedBallot : ((commit.userId ? judgeNames.get(commit.userId) : null) ?? t.judgeRemoved);
  for (const commit of entry.voteCommits) {
    const key = ranked ? (commit.userId ?? commit.id) : commit.id;
    if (judges.has(key)) continue;
    const place = commit.userId ? (placeByUser.get(commit.userId) ?? null) : null;
    judges.set(key, {
      name: nameOf(commit),
      place,
      outlier: isOutlier({ place, median }),
    });
  }
  const distinct = quorumCount(placed.map((ballot) => ({ userId: ballot.userId })));
  const pairMap = new Map<string, { subjectId: string; probeId: string; better: number; worse: number }>();
  for (const commit of entry.voteCommits) {
    const key = commit.probeEntryId;
    const pair = pairMap.get(key) ?? { subjectId: entry.id, probeId: commit.probeEntryId, better: 0, worse: 0 };
    if (commit.choice === "BETTER") pair.better += 1;
    else pair.worse += 1;
    pairMap.set(key, pair);
  }
  const duels = duelAgreements([...pairMap.values()]);
  const agreement = waveAgreement(duels, places);
  const confident = entry.voteCommits.filter((commit) => commit.confidence === "CONFIDENT").length;
  const unsure = entry.voteCommits.filter((commit) => commit.confidence === "UNSURE").length;
  const marked = confident + unsure;
  const hold = holdCopy(entry.holdReason, quorum, locale);
  const verdictLine = finalLine(distinct, quorum, locale);
  const placeLabel = shownPlace(
    {
      place: entry.placement?.place ?? null,
      points: publishedWavePoints(entry),
    },
    locale,
  );
  const awaiting = shownPlace({ place: null, points: 0 }, locale);
  const rootByWeek = new Map(roots.map((root) => [`${root.isoYear}-${root.isoWeek}`, root]));

  return (
    <div className="mx-auto max-w-xl px-5 py-10" data-testid="verdict-receipt" lang={locale === "pt" ? "pt-BR" : "en"}>
      <p className="text-xs uppercase tracking-[0.22em] text-gold">{t.kicker}</p>
      <h1 className="mt-2 font-serif text-5xl leading-none">{title}</h1>
      <p className="mt-3 text-ink/75">
        {showName ? (
          <Link href={keepPtPath(`/athlete/${entry.athlete.slug}`, locale)} className="hover:text-ocean">
            {entry.athlete.displayName}
          </Link>
        ) : (
          t.unnamed
        )}
        {ranked && placeLabel !== awaiting ? ` · ${placeLabel}` : ` · ${t.notRanked}`}
      </p>
      {ranked && verdictLine ? (
        <>
          <p className="mt-4 font-serif text-3xl">{verdictLine}</p>
          <p className="mt-2 text-sm leading-relaxed text-ink/75">{t.rankedLead}</p>
        </>
      ) : null}
      {hold && !ranked ? <p className="mt-4 border border-line bg-white px-4 py-3 text-sm leading-relaxed">{hold}</p> : null}

      <section className="mt-8 border border-line bg-white px-4 py-4">
        <h2 className="font-serif text-3xl">{t.judgesHeading}</h2>
        <p className="mt-2 text-3xl font-serif">
          {distinct}
        </p>
        <p className="mt-2 text-sm text-ink/70">{t.judgesBody}</p>
      </section>

      <section className="mt-8">
        <h2 className="font-serif text-3xl">{t.whoHeading}</h2>
        <p className="mt-2 text-sm text-ink/70">{t.whoBody}</p>
        {judges.size === 0 ? <p className="mt-3 text-sm text-ink/60">{t.noVotes}</p> : null}
        <ul className="mt-4 space-y-2">
          {[...judges.values()].map((judge) => (
            <li key={judge.name + String(judge.place)} className="border border-line bg-white px-3 py-3 text-sm">
              <p className="font-serif text-2xl">{judge.name}</p>
              <p className="mt-1 text-ink/70">
                {judge.place != null ? t.counted : t.notCounted}
                {judge.outlier ? t.outlier : ""}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="font-serif text-3xl">{t.whereHeading}</h2>
        <p className="mt-2 text-sm text-ink/70">
          {agreementCopy(places.length, agreement, locale)} {marked === 0 ? t.noMarks : t.marks(confident, unsure, marked)}
        </p>
        <ul className="mt-4 space-y-2">
          {duels.map((duel) => (
            <li key={duel.probeId} className="border border-line bg-white px-3 py-3 text-sm">
              <p className="font-serif text-2xl">
                {t.agreed(duel.agree, duel.total)}
              </p>
              <p className="mt-1 text-ink/70">
                {t.eachInserts}
                {duel.total >= 2 && duel.agree / duel.total < 0.6 ? t.split : ""}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="font-serif text-3xl">{t.hashesHeading}</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink/75">
          {t.hashesLead} <span className="font-mono">|</span>
          {t.hashesMid} <span className="font-mono">SHA-256(left|right)</span>
          {t.hashesAfterParent}{" "}
          <Link href={keepPtPath("/verify", locale)} className="text-ocean">
            {t.verifyLink}
          </Link>
          {t.hashesTail}
        </p>
        {roots.length === 0 ? <p className="mt-3 text-sm text-ink/60">{t.noRoot}</p> : null}
        <ul className="mt-4 space-y-2 text-sm">
          {roots.map((root) => (
            <li key={root.id} className="break-all border border-line bg-white px-3 py-3 font-mono text-xs">
              {root.isoYear}-W{String(root.isoWeek).padStart(2, "0")} · {root.voteCount} {t.votes(root.voteCount)}
              <span className="mt-1 block">{root.merkleRoot}</span>
            </li>
          ))}
        </ul>
        <ul className="mt-4 space-y-3">
          {entry.voteCommits.map((commit) => {
            const line = canonicalFromCommit(commit);
            const weekKey = `${commit.isoYear}-${commit.isoWeek}`;
            const root = rootByWeek.get(weekKey);
            return (
              <li key={commit.id} className="border border-line bg-white px-3 py-3 text-xs">
                <p className="font-serif text-base text-ink">
                  {nameOf(commit)} · {commit.choice === "BETTER" ? t.higher : t.lower}
                  {commit.confidence === "CONFIDENT" ? ` · ${t.confident}` : commit.confidence === "UNSURE" ? ` · ${t.unsure}` : ""}
                </p>
                <p className="mt-2 break-all font-mono text-ink/80">{commit.payloadHash}</p>
                <p className="mt-2 break-all font-mono text-ink/55">{line}</p>
                <p className="mt-2 text-ink/60">{root ? t.insideHash : t.waitingHash}</p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function receiptAccess(entry: {
  athlete: {
    birthDate: Date;
    user: { accountStatus: "ACTIVE" | "PENDING_GUARDIAN"; signedUpMinor: boolean; publicOptIn: boolean };
  };
}) {
  return athleteAccess({
    birthDate: entry.athlete.birthDate,
    accountStatus: entry.athlete.user.accountStatus,
    signedUpMinor: entry.athlete.user.signedUpMinor,
    publicOptIn: entry.athlete.user.publicOptIn,
  });
}

function loadReceipt(id: string) {
  return prisma.entry.findUnique({
    where: { id },
    include: {
      athlete: {
        select: {
          displayName: true,
          slug: true,
          userId: true,
          birthDate: true,
          user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
        },
      },
      theme: { select: { name: true, slug: true } },
      placement: { select: { place: true } },
      voteCommits: { orderBy: { committedAt: "asc" } },
    },
  });
}

function uniqueWeeks(commits: { isoYear: number; isoWeek: number }[]): { isoYear: number; isoWeek: number }[] {
  const seen = new Set<string>();
  const weeks: { isoYear: number; isoWeek: number }[] = [];
  for (const commit of commits) {
    const key = `${commit.isoYear}-${commit.isoWeek}`;
    if (seen.has(key)) continue;
    seen.add(key);
    weeks.push({ isoYear: commit.isoYear, isoWeek: commit.isoWeek });
  }
  return weeks;
}
