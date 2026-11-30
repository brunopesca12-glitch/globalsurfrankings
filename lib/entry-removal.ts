import { prisma } from "@/lib/db";

/** The desk log is kept for five years. The app does not update or delete those rows. */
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
}): Promise<void> {
  const entry = await prisma.entry.findUnique({
    where: { id: input.entryId },
    select: { status: true, placement: { select: { id: true } } },
  });
  if (!entry || entry.status === "REMOVED") return;
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.entryRemoval.create({
      data: {
        entryId: input.entryId,
        removedById: input.removedById,
        reason: input.reason,
        detail: input.detail,
        decisionNote: input.decisionNote ?? "",
        retainUntil: removalRetainUntil(now),
      },
    });
    if (entry.placement) await tx.placement.delete({ where: { id: entry.placement.id } });
    // Open ballots are the judging queue. Sealed ballots stay, so the week is not rejudged.
    await tx.ballot.deleteMany({ where: { entryId: input.entryId, status: "OPEN" } });
    await tx.entry.update({ where: { id: input.entryId }, data: { status: "REMOVED" } });
  });
}

/** Deletes log rows whose five-year retainUntil has passed. The database trigger rejects every other delete. */
export async function purgeExpiredRemovalLogs(now: Date): Promise<number> {
  const result = await prisma.entryRemoval.deleteMany({ where: { retainUntil: { lte: now } } });
  return result.count;
}
