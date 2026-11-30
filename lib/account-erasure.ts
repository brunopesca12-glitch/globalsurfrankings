import { prisma } from "@/lib/db";
import { eraseAccount } from "@/lib/erasure";

/** Deletes accounts whose scheduled erasure is due. The removal log is not part of this delete. */
export async function eraseDueAccounts(now: Date): Promise<number> {
  const due = await prisma.accountErasure.findMany({ where: { eraseAfter: { lte: now } } });
  for (const row of due) {
    await eraseAccount(row.userId);
    await prisma.accountErasure.delete({ where: { id: row.id } });
  }
  return due.length;
}
