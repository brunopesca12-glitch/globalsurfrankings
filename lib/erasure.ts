import { del } from "@vercel/blob";
import { prisma } from "@/lib/db";
import { isVercelBlobUrl } from "@/lib/video-bytes";

export function blobUrlsToDelete(videoUrls: readonly string[]): string[] {
  return videoUrls.filter((url) => isVercelBlobUrl(url));
}

/** The hash stays. The judge id does not. */
export function anonymizeCommit<T extends { id: string; payloadHash: string }>(commit: T): { id: string; payloadHash: string; userId: null } {
  return { id: commit.id, payloadHash: commit.payloadHash, userId: null };
}

/**
 * Deletes the account's videos (Blob objects and private originals), profile,
 * email, and personal fields. Sealed vote hashes remain, with no judge id.
 */
export async function eraseAccount(userId: string): Promise<{ commitsKept: number; blobs: number }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { athlete: { include: { entries: { select: { id: true, videoUrl: true } } } } },
  });
  if (!user) return { commitsKept: 0, blobs: 0 };

  const guardian = await prisma.guardian.findUnique({ where: { userId }, select: { email: true } });
  const outboxTo = [user.email, guardian?.email].filter((email): email is string => Boolean(email));
  if (outboxTo.length > 0) {
    await prisma.emailOutbox.deleteMany({ where: { toEmail: { in: outboxTo } } });
  }

  const entries = user.athlete?.entries ?? [];
  const blobs = blobUrlsToDelete(entries.map((entry) => entry.videoUrl));
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    for (const url of blobs) {
      await del(url).catch(() => undefined);
    }
  }

  const commits = await prisma.voteCommit.findMany({
    where: { userId },
    select: { id: true, payloadHash: true },
  });
  if (commits.length > 0) {
    await prisma.voteCommit.updateMany({
      where: { id: { in: commits.map((commit) => commit.id) } },
      data: { userId: null, comparisonId: null },
    });
  }

  if (entries.length > 0) {
    // EntryRemoval has no foreign key to Entry. Deleting the wave does not delete a BAN hash.
    await prisma.entry.deleteMany({ where: { id: { in: entries.map((entry) => entry.id) } } });
  }
  await prisma.conductCase.updateMany({
    where: { OR: [{ userId }, { subjectUserId: userId }], status: { in: ["OPEN", "DEFENSE"] } },
    data: { status: "ARCHIVED" },
  });
  await prisma.user.delete({ where: { id: userId } });
  return { commitsKept: commits.length, blobs: blobs.length };
}
