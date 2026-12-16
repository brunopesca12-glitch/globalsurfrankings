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
import { openedJudgeByUser } from "@/lib/public-log/opened-label";
import { appNow } from "@/lib/qa-clock";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const entry = await loadReceipt((await params).id);
  const hidden = !entry || !surfaceIsOpen(receiptAccess(entry), "receipt");
  return { title: hidden ? "Ranked privately" : "Verdict receipt", robots: pageRobots(hidden) };
}

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entry = await loadReceipt(id);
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
          athlete: { select: { slug: true, birthDate: true } },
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
            birthDate: user.athlete?.birthDate ?? user.birthDate,
            signedUpMinor: user.signedUpMinor,
            on: now,
            secret,
          }),
      );
    }
  }
  const nameOf = (commit: { userId: string | null }) =>
    !ranked ? "Sealed ballot" : ((commit.userId ? judgeNames.get(commit.userId) : null) ?? "Judge (account removed)");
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
  const hold = holdCopy(entry.holdReason, quorum);
  const verdictLine = finalLine(distinct, quorum);
  const placeLabel = shownPlace({
    place: entry.placement?.place ?? null,
    points: publishedWavePoints(entry),
  });
  const rootByWeek = new Map(roots.map((root) => [`${root.isoYear}-${root.isoWeek}`, root]));

  return (
    <div className="mx-auto max-w-xl px-5 py-10">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Verdict receipt</p>
      <h1 className="mt-2 font-serif text-5xl leading-none">{title}</h1>
      <p className="mt-3 text-ink/75">
        {showName ? (
          <Link href={`/athlete/${entry.athlete.slug}`} className="hover:text-ocean">
            {entry.athlete.displayName}
          </Link>
        ) : (
          "The surfer stays unnamed until Monday ranks the wave."
        )}
        {ranked && placeLabel !== "Awaiting verdict" ? ` · ${placeLabel}` : " · not ranked"}
      </p>
      {ranked && verdictLine ? (
        <>
          <p className="mt-4 font-serif text-3xl">{verdictLine}</p>
          <p className="mt-2 text-sm leading-relaxed text-ink/75">
            Each judge inserts one new wave into their own list. The verdict is published on Monday at 12:00 UTC−03. Ballots stay sealed during the week; when judging closes, each judge&apos;s final ballot is opened in the public log.
          </p>
        </>
      ) : null}
      {hold && !ranked ? <p className="mt-4 border border-line bg-white px-4 py-3 text-sm leading-relaxed">{hold}</p> : null}

      <section className="mt-8 border border-line bg-white px-4 py-4">
        <h2 className="font-serif text-3xl">Judges who placed this wave</h2>
        <p className="mt-2 text-3xl font-serif">
          {distinct}
        </p>
        <p className="mt-2 text-sm text-ink/70">
          Each judge inserts one new wave into their own list. A judge counts once. Short of that, the wave is not ranked and rolls to the next
          Monday. The verdict is published on Monday at 12:00 UTC−03.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="font-serif text-3xl">Who placed it</h2>
        <p className="mt-2 text-sm text-ink/70">
          Ballots are sealed during the week. When judging closes, each judge&apos;s final ballot is opened in the public log under the judge&apos;s name.
        </p>
        {judges.size === 0 ? <p className="mt-3 text-sm text-ink/60">No committed votes on this wave yet.</p> : null}
        <ul className="mt-4 space-y-2">
          {[...judges.values()].map((judge) => (
            <li key={judge.name + String(judge.place)} className="border border-line bg-white px-3 py-3 text-sm">
              <p className="font-serif text-2xl">{judge.name}</p>
              <p className="mt-1 text-ink/70">
                {judge.place != null ? "Counted." : "Not counted."}
                {judge.outlier ? " Outlier on the place." : ""}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="font-serif text-3xl">Where judges placed it</h2>
        <p className="mt-2 text-sm text-ink/70">
          {agreementCopy(places.length, agreement)} {marked === 0 ? "No confidence marks yet." : `${confident} confident, ${unsure} unsure, of ${marked} marks.`}
        </p>
        <ul className="mt-4 space-y-2">
          {duels.map((duel) => (
            <li key={duel.probeId} className="border border-line bg-white px-3 py-3 text-sm">
              <p className="font-serif text-2xl">
                {duel.agree}/{duel.total} agreed
              </p>
              <p className="mt-1 text-ink/70">
                Each judge inserts the wave into their own list.
                {duel.total >= 2 && duel.agree / duel.total < 0.6 ? " Split." : ""}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="font-serif text-3xl">Check the hashes</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink/75">
          Each vote is SHA-256 of one line: vote id, the subject wave, the other wave, the choice, the time, and a
          nonce, separated by <span className="font-mono">|</span>. The line has no judge id and no judge code. The
          published hash is a Merkle tree of those hashes, sorted,
          parent <span className="font-mono">SHA-256(left|right)</span>, odd leaf paired with itself.{" "}
          <Link href="/verify" className="text-ocean">
            Verify a line
          </Link>
          . Nothing is anchored yet.
        </p>
        {roots.length === 0 ? <p className="mt-3 text-sm text-ink/60">Monday has not published a root for these votes yet.</p> : null}
        <ul className="mt-4 space-y-2 text-sm">
          {roots.map((root) => (
            <li key={root.id} className="break-all border border-line bg-white px-3 py-3 font-mono text-xs">
              {root.isoYear}-W{String(root.isoWeek).padStart(2, "0")} · {root.voteCount} votes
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
                  {nameOf(commit)} · {commit.choice === "BETTER" ? "Higher" : "Lower"}
                  {commit.confidence === "CONFIDENT" ? " · Confident" : commit.confidence === "UNSURE" ? " · Unsure" : ""}
                </p>
                <p className="mt-2 break-all font-mono text-ink/80">{commit.payloadHash}</p>
                <p className="mt-2 break-all font-mono text-ink/55">{line}</p>
                <p className="mt-2 text-ink/60">{root ? "Inside the published hash." : "Waiting for the published hash."}</p>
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
