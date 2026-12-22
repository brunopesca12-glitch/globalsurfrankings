import type { PrismaClient } from "@prisma/client";
import { deletePrivateBlob, recordBlobDeleteFailure } from "./blob-object";
import { auditCloseAfterSeasonEnd } from "./season-audit";

/**
 * Move every stored original onto the audit close of the season that wave belongs to.
 * Older rows still carry the previous 30-day or 90-day clock.
 */
export async function alignOriginalRetentionToSeasonAudit(db: PrismaClient): Promise<number> {
  const rows = await db.privateFootage.findMany({
    select: { entryId: true, retainUntil: true, entry: { select: { season: { select: { endsOn: true } } } } },
  });
  let updated = 0;
  for (const row of rows) {
    if (!row.entry?.season?.endsOn || !row.retainUntil) continue;
    const next = auditCloseAfterSeasonEnd(row.entry.season.endsOn);
    if (row.retainUntil.getTime() === next.getTime()) continue;
    await db.privateFootage.update({ where: { entryId: row.entryId }, data: { retainUntil: next } });
    updated += 1;
  }
  return updated;
}

/**
 * Deletes private originals whose retention date has passed, including the Blob object.
 * A playback file that lives only on EntryMedia is not on this clock.
 * A missing Blob object is ignored. A failed delete leaves the row so the next run can retry.
 */
export async function purgeExpiredPrivateFootage(db: PrismaClient, now = new Date()): Promise<number> {
  const due = await db.privateFootage.findMany({
    where: { retainUntil: { lte: now } },
    select: { entryId: true, blobPath: true },
  });
  const gone: string[] = [];
  for (const row of due) {
    if (row.blobPath) {
      const outcome = await deletePrivateBlob(row.blobPath);
      if (outcome !== "deleted" && outcome !== "missing") {
        recordBlobDeleteFailure(row.blobPath);
        continue;
      }
    }
    gone.push(row.entryId);
  }
  if (gone.length === 0) return 0;
  const removed = await db.privateFootage.deleteMany({ where: { entryId: { in: gone } } });
  return removed.count;
}
