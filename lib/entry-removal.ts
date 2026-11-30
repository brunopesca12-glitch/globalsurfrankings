import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { CaseClosePlan } from "@/lib/footage-hold";

type RemovalDb = Prisma.TransactionClient | PrismaClient;

/** The desk log is kept for five calendar years. Only the compliance cron deletes a row, and only after that date. */
export const ENTRY_REMOVAL_RETENTION_YEARS = 5;

export function removalRetainUntil(from: Date): Date {
  const until = new Date(from);
  until.setUTCFullYear(until.getUTCFullYear() + ENTRY_REMOVAL_RETENTION_YEARS);
  return until;
}

/**
 * Takes this entry off the board.
 * Art. 42: other placements are not renumbered, and the week is not rejudged.
 * The log row is insert-only.
 */
export async function annulEntryPlacement(input: {
  entryId: string;
  removedById: string;
  reason: string;
  detail: string;
  decisionNote?: string;
  contentSha256?: string | null;
  publicSha256?: string | null;
  frameHashes?: string[];
  purgeAfter?: Date;
  /** Set when plan.removals was already written for this wave. */
  skipLog?: boolean;
}, db?: RemovalDb): Promise<void> {
  const run = async (tx: RemovalDb) => {
    const now = new Date();
    const entry = await tx.entry.findUnique({
      where: { id: input.entryId },
      select: { status: true, placement: { select: { id: true } } },
    });
    if (!entry || entry.status === "REMOVED") return;
    if (!input.skipLog) {
      await tx.entryRemoval.create({
        data: {
          entryId: input.entryId,
          removedById: input.removedById,
          reason: input.reason,
          detail: input.detail,
          decisionNote: input.decisionNote ?? "",
          retainUntil: removalRetainUntil(now),
          contentSha256: input.contentSha256 ?? null,
          publicSha256: input.publicSha256 ?? null,
          frameHashes: input.frameHashes ?? [],
          purgeAfter: input.purgeAfter ?? removalRetainUntil(now),
        },
      });
    }
    if (entry.placement) await tx.placement.delete({ where: { id: entry.placement.id } });
    // Open ballots are the judging queue. Sealed ballots stay, so the week is not rejudged.
    await tx.ballot.deleteMany({ where: { entryId: input.entryId, status: "OPEN" } });
    await tx.entry.update({ where: { id: input.entryId }, data: { status: "REMOVED" } });
  };
  if (db) {
    await run(db);
    return;
  }
  await prisma.$transaction(run);
}

/** Writes one append-only row per banned wave. Call this before any deletion. */
export async function recordBanRemovals(db: RemovalDb, input: {
  rows: CaseClosePlan["removals"];
  removedById: string;
  reason: string;
  detail: string;
  decisionNote: string;
}): Promise<void> {
  if (input.rows.length === 0) return;
  await db.entryRemoval.createMany({
    data: input.rows.map((row) => ({
      entryId: row.entryId,
      removedById: input.removedById,
      reason: input.reason,
      detail: input.detail,
      decisionNote: input.decisionNote,
      retainUntil: row.purgeAfter,
      purgeAfter: row.purgeAfter,
      contentSha256: row.contentSha256,
      publicSha256: row.publicSha256,
      frameHashes: row.frameHashes,
    })),
  });
}

/**
 * The cron is the only deleter. A row goes only after its five-year purgeAfter,
 * and only when no open conduct case or unresolved report covers that wave or account.
 * The database trigger still refuses a delete while retainUntil is in the future.
 */
export async function purgeExpiredRemovalLogs(now: Date): Promise<number> {
  const [flags, cases] = await Promise.all([
    prisma.publicationFlag.findMany({ where: { resolvedAt: null }, select: { entryId: true } }),
    prisma.conductCase.findMany({
      where: { status: { in: ["OPEN", "DEFENSE"] } },
      select: { entryId: true, userId: true, subjectUserId: true },
    }),
  ]);
  const blocked = new Set<string>();
  const accountUsers = new Set<string>();
  for (const flag of flags) blocked.add(flag.entryId);
  for (const row of cases) {
    if (row.entryId) blocked.add(row.entryId);
    if (row.userId) accountUsers.add(row.userId);
    if (row.subjectUserId) accountUsers.add(row.subjectUserId);
  }
  if (accountUsers.size > 0) {
    const owned = await prisma.entry.findMany({
      where: { athlete: { userId: { in: [...accountUsers] } } },
      select: { id: true },
    });
    for (const entry of owned) blocked.add(entry.id);
  }
  const due = await prisma.entryRemoval.findMany({
    where: {
      purgeAfter: { lte: now },
      retainUntil: { lte: now },
      ...(blocked.size > 0 ? { entryId: { notIn: [...blocked] } } : {}),
    },
    select: { id: true, entryId: true },
  });
  if (due.length === 0) return 0;
  const result = await prisma.$transaction(async (tx) => {
    await tx.entry.updateMany({
      where: { id: { in: due.map((row) => row.entryId) }, status: "REMOVED" },
      data: { contentSha256: null, publicSha256: null, frameHashes: [] },
    });
    return tx.entryRemoval.deleteMany({ where: { id: { in: due.map((row) => row.id) } } });
  });
  return result.count;
}
