import type { PrismaClient } from "@prisma/client";
import { deletePrivateBlob, recordBlobDeleteFailure } from "./blob-object";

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
