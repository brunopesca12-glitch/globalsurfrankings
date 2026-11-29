import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { themeBySlug } from "@/lib/catalogue";
import { prisma } from "@/lib/db";
import { shownPlace } from "@/lib/format";
import { placementPoints } from "@/lib/points";
import { ordinalMedian } from "@/lib/median";
import { athleteAccess, pageRobots, surfaceIsOpen } from "@/lib/minor-privacy";
import {
  duelAgreements,
  finalLine,
  holdCopy,
  isOutlier,
  verdictQuorum,
  waveAgreement,
} from "@/lib/receipt";
import { canonicalFromCommit } from "@/lib/vote-commit";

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

  const placeByUser = new Map(ballots.map((ballot) => [ballot.userId, ballot.place]));
  const places = ballots.map((ballot) => ballot.place).filter((place): place is number => place != null);
  const median = ordinalMedian(places);
  const judges = new Map<
    string,
    { pseudonym: string; eyeScore: number; eyeLevel: string; qualified: boolean; calibrated: boolean; place: number | null; outlier: boolean }
  >();
  for (const commit of entry.voteCommits) {
    if (judges.has(commit.pseudonym)) continue;
    const place = commit.userId ? (placeByUser.get(commit.userId) ?? null) : null;
    judges.set(commit.pseudonym, {
      pseudonym: commit.pseudonym,
      eyeScore: commit.eyeScore,
      eyeLevel: commit.eyeLevel,
      qualified: commit.qualified,
      calibrated: commit.calibrated,
      place,
      outlier: isOutlier({ place, median }),
    });
  }
  const counted = entry.voteCommits.filter((commit) => commit.calibrated && commit.qualified);
  const distinct = new Set(counted.map((commit) => commit.userId)).size;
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
  const field = await prisma.entry.count({
    where: {
      status: "PLACED",
      themeId: entry.themeId,
      category: entry.category,
      sex: entry.sex,
      isoYear: entry.isoYear,
      isoWeek: entry.isoWeek,
      seasonId: entry.seasonId,
    },
  });
  const placePoints = entry.placement ? placementPoints(entry.placement.place, field) : 0;
  const placeLabel = shownPlace({ place: entry.placement?.place ?? null, points: placePoints });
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
            Judges compare the waves. The verdict is published on Monday at 12:00 (São Paulo). GSR records that these judges judged, and that the votes are sealed and can be checked.
          </p>
        </>
      ) : null}
      {hold && !ranked ? <p className="mt-4 border border-line bg-white px-4 py-3 text-sm leading-relaxed">{hold}</p> : null}

      <section className="mt-8 border border-line bg-white px-4 py-4">
        <h2 className="font-serif text-3xl">Judges who compared this wave</h2>
        <p className="mt-2 text-3xl font-serif">
          {distinct}
        </p>
        <p className="mt-2 text-sm text-ink/70">
          Judges compare the waves. A judge counts once. Short of that, the wave is not ranked and rolls to the next
          Monday. The verdict is published on Monday at 12:00 (São Paulo).
        </p>
      </section>

      <section className="mt-8">
        <h2 className="font-serif text-3xl">Who compared it</h2>
        <p className="mt-2 text-sm text-ink/70">
          Codes change with every wave. Eye scores are totals, not a score next to a vote. A single vote is not a public identity.
        </p>
        <PanelSummary judges={[...judges.values()]} />
        {judges.size === 0 ? <p className="mt-3 text-sm text-ink/60">No committed votes on this wave yet.</p> : null}
        <ul className="mt-4 space-y-2">
          {[...judges.values()].map((judge) => (
            <li key={judge.pseudonym} className="border border-line bg-white px-3 py-3 text-sm">
              <p className="font-serif text-2xl">{judge.pseudonym}</p>
              <p className="mt-1 text-ink/70">
                {judge.calibrated && judge.qualified ? "Counted." : "Not counted."}
                {judge.outlier ? " Outlier on the place." : ""}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="font-serif text-3xl">Deciding duels</h2>
        <p className="mt-2 text-sm text-ink/70">
          Agreement {Math.round(agreement * 100)}%. {marked === 0 ? "No confidence marks yet." : `${confident} confident, ${unsure} unsure, of ${marked} marks.`}
        </p>
        <ul className="mt-4 space-y-2">
          {duels.map((duel) => (
            <li key={duel.probeId} className="border border-line bg-white px-3 py-3 text-sm">
              <p className="font-serif text-2xl">
                {duel.agree}/{duel.total} agreed
              </p>
              <p className="mt-1 text-ink/70">
                The new wave {duel.majority === "BETTER" ? "goes higher" : "sits lower"} than the wave it was compared with.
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
          weekly root is a Merkle tree of those hashes, sorted,
          parent <span className="font-mono">SHA-256(left|right)</span>, odd leaf paired with itself.{" "}
          <Link href="/verify" className="text-ocean">
            Verify a line
          </Link>
          . The root is ready to anchor on a chain later. Nothing is anchored yet.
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
                  {commit.pseudonym} · {commit.choice === "BETTER" ? "Higher" : "Lower"}
                  {commit.confidence === "CONFIDENT" ? " · Confident" : commit.confidence === "UNSURE" ? " · Unsure" : ""}
                </p>
                <p className="mt-2 break-all font-mono text-ink/80">{commit.payloadHash}</p>
                <p className="mt-2 break-all font-mono text-ink/55">{line}</p>
                <p className="mt-2 text-ink/60">{root ? "Inside the weekly root." : "Waiting for the weekly root."}</p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function PanelSummary({
  judges,
}: {
  judges: { eyeScore: number; eyeLevel: string }[];
}) {
  if (judges.length === 0) return null;
  const mean = Math.round(judges.reduce((sum, judge) => sum + judge.eyeScore, 0) / judges.length);
  const levels = new Map<string, number>();
  for (const judge of judges) levels.set(judge.eyeLevel, (levels.get(judge.eyeLevel) ?? 0) + 1);
  return (
    <p className="mt-3 text-sm text-ink/80">
      {judges.length} judges. Mean eye score {mean}.{" "}
      {[...levels.entries()].map(([level, count]) => `${level} ${count}`).join(" · ")}.
    </p>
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
