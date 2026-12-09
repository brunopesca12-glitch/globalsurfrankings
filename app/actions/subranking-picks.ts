"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listHashtags } from "@/lib/data";
import { cleanPicks, mergePicks } from "@/lib/subranking-picks";

export type PicksResult = { ok: true; picks: string[] } | { ok: false; picks: null };

/** Replaces the signed-in user's picked sub-rankings with `tags` (cleaned against the existing ones). */
export async function saveSubRankingPicks(tags: unknown): Promise<PicksResult> {
  const session = await auth().catch(() => null);
  const userId = session?.user?.id;
  if (!userId) return { ok: false, picks: null };
  const picks = cleanPicks(await listHashtags(), tags);
  await prisma.subRankingPick.upsert({
    where: { userId },
    create: { userId, tags: picks },
    update: { tags: picks },
  });
  return { ok: true, picks };
}

/** On sign-in: the visitor's localStorage list joins the account list (account order first). */
export async function mergeVisitorSubRankingPicks(visitor: unknown): Promise<PicksResult> {
  const session = await auth().catch(() => null);
  const userId = session?.user?.id;
  if (!userId) return { ok: false, picks: null };
  const all = await listHashtags();
  const row = await prisma.subRankingPick.findUnique({ where: { userId } });
  const picks = mergePicks(all, row?.tags ?? [], visitor);
  await prisma.subRankingPick.upsert({
    where: { userId },
    create: { userId, tags: picks },
    update: { tags: picks },
  });
  return { ok: true, picks };
}
