import { prisma } from "@/lib/db";
import { isEnvelopedPath } from "@/lib/envelope";
import { judgingWeek } from "@/lib/iso-week";
import { appNow } from "@/lib/qa-clock";

export type PoolClip = { id: string; src: string };

/**
 * Real Pool Ride envelopes already on this server. Never mirrored.
 * An empty database returns an empty list; callers show a still fallback.
 */
export async function listPoolClips(limit: number): Promise<PoolClip[]> {
  try {
    const rows = await prisma.entry.findMany({
      where: {
        theme: { slug: "wave-pool" },
        media: { is: { envelopedPath: { startsWith: "enveloped/" } } },
      },
      select: { id: true, media: { select: { envelopedPath: true } } },
      orderBy: { createdAt: "desc" },
      take: Math.max(1, limit),
    });
    return rows
      .filter((row) => isEnvelopedPath(row.media?.envelopedPath))
      .map((row) => ({ id: row.id, src: `/media/showcase/pool?id=${encodeURIComponent(row.id)}` }));
  } catch {
    return [];
  }
}

/** True when the open judging week has at least one submitted wave. A read failure keeps the Judge button. */
export async function weekHasOpenWaves(): Promise<boolean> {
  try {
    const week = judgingWeek(appNow());
    const count = await prisma.entry.count({
      where: { status: "SUBMITTED", isoYear: week.isoYear, isoWeek: week.isoWeek },
    });
    return count > 0;
  } catch {
    return true;
  }
}
