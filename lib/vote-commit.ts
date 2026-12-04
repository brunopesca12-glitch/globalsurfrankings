import { prisma } from "@/lib/db";
import { loadEyeSnapshot } from "@/lib/eye-record";
import { judgingWeek } from "@/lib/iso-week";
import { meanAbsoluteDeviation } from "@/lib/tribunal";
import {
  calibrationMinimum,
  canonicalVote,
  waveJudgeCode,
  newNonce,
  receiptHmacSecret,
  voteHash,
} from "@/lib/receipt";

/** Stores the SHA-256 commitment for the comparison just written on this ballot. */
export async function commitLatestComparison(userId: string, ballotId: string): Promise<string | null> {
  const comparison = await prisma.ballotComparison.findFirst({
    where: { ballotId, ballot: { userId } },
    orderBy: { createdAt: "desc" },
    include: {
      ballot: {
        select: {
          entryId: true,
          entry: { select: { theme: { select: { slug: true } } } },
        },
      },
    },
  });
  if (!comparison) return null;
  const existing = await prisma.voteCommit.findUnique({
    where: { comparisonId: comparison.id },
    select: { id: true },
  });
  if (existing) return existing.id;

  const [answers, queueMean] = await Promise.all([
    prisma.calibrationAnswer.count({ where: { userId } }),
    prisma.ballot.findMany({
      where: { userId, status: "SEALED", place: { not: null }, entry: { placement: { isNot: null } } },
      select: { place: true, entry: { select: { placement: { select: { place: true } } } } },
    }),
  ]);
  const pairs = queueMean
    .filter((row) => row.place != null && row.entry.placement)
    .map((row) => ({ ballotPlace: row.place!, finalPlace: row.entry.placement!.place }));
  const eye = await loadEyeSnapshot(userId, meanAbsoluteDeviation(pairs), pairs.length);
  const minimum = calibrationMinimum();
  const week = judgingWeek(comparison.createdAt);
  const nonce = newNonce();
  const secret = receiptHmacSecret();
  const pseudonym = secret
    ? waveJudgeCode(userId, comparison.ballot.entryId, secret)
    : `J-${nonce.slice(0, 8).toUpperCase()}`;
  const timestamp = comparison.createdAt.toISOString();
  const choice = comparison.result;
  const hash = voteHash({
    voteId: comparison.id,
    subjectId: comparison.ballot.entryId,
    probeId: comparison.probeEntryId,
    choice,
    timestamp,
    nonce,
  });
  const created = await prisma.voteCommit.create({
    data: {
      comparisonId: comparison.id,
      entryId: comparison.ballot.entryId,
      probeEntryId: comparison.probeEntryId,
      userId,
      pseudonym,
      choice,
      nonce,
      committedAt: comparison.createdAt,
      payloadHash: hash,
      eyeScore: eye.score,
      eyeLevel: eye.level,
      qualified: true,
      calibrated: answers >= minimum,
      themeSlug: comparison.ballot.entry.theme.slug,
      isoYear: week.isoYear,
      isoWeek: week.isoWeek,
    },
    select: { id: true },
  });
  return created.id;
}

export function canonicalFromCommit(commit: {
  id: string;
  comparisonId: string | null;
  entryId: string;
  probeEntryId: string;
  choice: "BETTER" | "WORSE";
  committedAt: Date;
  nonce: string;
}): string {
  return canonicalVote({
    voteId: commit.comparisonId ?? commit.id,
    subjectId: commit.entryId,
    probeId: commit.probeEntryId,
    choice: commit.choice,
    timestamp: commit.committedAt.toISOString(),
    nonce: commit.nonce,
  });
}
