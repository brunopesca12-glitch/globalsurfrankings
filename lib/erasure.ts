import { prisma } from "@/lib/db";
import { deleteBlobTargets } from "@/lib/blob-object";
import { isVercelBlobUrl } from "@/lib/video-bytes";
import { isEnvelopedPath } from "@/lib/envelope";

export function blobUrlsToDelete(videoUrls: readonly string[]): string[] {
  return videoUrls.filter((url) => isVercelBlobUrl(url));
}

type FootageRef = {
  videoUrl: string;
  media?: { blobPath: string | null; envelopedPath?: string | null } | null;
  privateFootage?: { blobPath: string | null } | null;
};

/** Blob URLs and pathnames for an account's videos. Each value is deleted once. */
export function footageBlobTargets(entries: readonly FootageRef[]): string[] {
  const targets: string[] = [];
  const seen = new Set<string>();
  const add = (value: string | null | undefined) => {
    if (!value || seen.has(value)) return;
    seen.add(value);
    targets.push(value);
  };
  for (const entry of entries) {
    for (const url of blobUrlsToDelete([entry.videoUrl])) add(url);
    add(entry.media?.blobPath);
    // The platform-rendered envelope (lib/envelope-job.ts) carries the surfer's name: it goes with the wave.
    if (isEnvelopedPath(entry.media?.envelopedPath)) add(entry.media?.envelopedPath);
    add(entry.privateFootage?.blobPath);
  }
  return targets;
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
    include: {
      athlete: {
        include: {
          entries: {
            select: {
              id: true,
              videoUrl: true,
              media: { select: { blobPath: true, envelopedPath: true } },
              privateFootage: { select: { blobPath: true } },
            },
          },
        },
      },
    },
  });
  if (!user) return { commitsKept: 0, blobs: 0 };

  const guardian = await prisma.guardian.findUnique({ where: { userId }, select: { email: true } });
  const outboxTo = [user.email, guardian?.email].filter((email): email is string => Boolean(email));
  if (outboxTo.length > 0) {
    await prisma.emailOutbox.deleteMany({ where: { toEmail: { in: outboxTo } } });
  }

  const entries = user.athlete?.entries ?? [];
  const blobs = footageBlobTargets(entries);
  await deleteBlobTargets(blobs);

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
    await prisma.entry.deleteMany({ where: { id: { in: entries.map((entry) => entry.id) } } });
  }
  await prisma.user.delete({ where: { id: userId } });
  return { commitsKept: commits.length, blobs: blobs.length };
}
