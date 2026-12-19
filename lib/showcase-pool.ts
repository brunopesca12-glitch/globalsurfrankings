import { prisma } from "@/lib/db";
import { isEnvelopedPath } from "@/lib/envelope";
import { judgingWeek } from "@/lib/iso-week";
import { appNow } from "@/lib/qa-clock";

export type PoolClip = { id: string; src: string };

export type PracticePoolRow = {
  id: string;
  category: string;
  sex: string;
  createdAt: Date;
};

/** Division key: category + sex. Practice never mixes two of these. */
export function practiceEditionKey(row: { category: string; sex: string }): string {
  return `${row.category}:${row.sex}`;
}

/**
 * Pick `limit` clips from one division. Prefer Men's Open (OPEN + M) when that
 * division has enough enveloped waves; otherwise the first division that does.
 * Returns an empty list when no single division has `limit` waves.
 */
export function pickPracticeClips<T extends PracticePoolRow>(rows: readonly T[], limit: number): T[] {
  const need = Math.max(1, limit);
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = practiceEditionKey(row);
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }
  for (const list of groups.values()) {
    list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || (a.id < b.id ? -1 : 1));
  }
  const preferred = groups.get("OPEN:M");
  if (preferred && preferred.length >= need) return preferred.slice(0, need);
  const eligible = [...groups.entries()]
    .filter(([, list]) => list.length >= need)
    .sort((a, b) => {
      const newest = (b[1][0]?.createdAt.getTime() ?? 0) - (a[1][0]?.createdAt.getTime() ?? 0);
      if (newest !== 0) return newest;
      return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
    });
  return eligible[0]?.[1].slice(0, need) ?? [];
}

/**
 * Real Pool Ride envelopes already on this server. Never mirrored.
 * The three practice waves always come from one division.
 * An empty database returns an empty list; callers show a still fallback.
 */
export async function listPoolClips(limit: number): Promise<PoolClip[]> {
  try {
    const rows = await prisma.entry.findMany({
      where: {
        theme: { slug: "wave-pool" },
        media: { is: { envelopedPath: { startsWith: "enveloped/" } } },
      },
      select: {
        id: true,
        category: true,
        sex: true,
        createdAt: true,
        media: { select: { envelopedPath: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    const enveloped = rows.filter((row) => isEnvelopedPath(row.media?.envelopedPath));
    return pickPracticeClips(enveloped, limit).map((row) => ({
      id: row.id,
      src: `/media/showcase/pool?id=${encodeURIComponent(row.id)}`,
    }));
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
