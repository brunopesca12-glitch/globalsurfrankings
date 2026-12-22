"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { normalizeHashtag } from "@/lib/leaderboard";
import { isReservedSubrankingTag } from "@/lib/reserved-subranking-tags";
import { isFamousSpotTag } from "@/lib/subranking-kinds";
import { planSubRankingCreate } from "@/lib/subranking-create";
import { listHashtags } from "@/lib/data";

export async function updateWaveSpot(entryId: string, raw: string): Promise<{ ok: true; tag: string } | { ok: false; error: string }> {
  const session = await auth().catch(() => null);
  if (!session?.user?.id) return { ok: false, error: "Sign in to edit the Spot." };
  const athlete = await prisma.athlete.findUnique({ where: { userId: session.user.id }, select: { id: true, hashtags: true } });
  if (!athlete) return { ok: false, error: "No athlete profile." };
  const entry = await prisma.entry.findFirst({ where: { id: entryId, athleteId: athlete.id } });
  if (!entry) return { ok: false, error: "Wave not found." };

  const tag = normalizeHashtag(raw.replace(/#/g, ""));
  if (!tag) return { ok: false, error: "Type a Spot name." };
  if (isReservedSubrankingTag(tag) && !isFamousSpotTag(tag)) return { ok: false, error: "That name is reserved." };

  const existing = await prisma.subRanking.findUnique({ where: { tag } });
  if (existing && existing.kind !== "SPOT") return { ok: false, error: "That name is a Crew, not a Spot." };
  if (!existing) {
    const plan = planSubRankingCreate(await listHashtags(), tag);
    if (plan.kind === "invalid") return { ok: false, error: "That Spot name cannot be used." };
    await prisma.subRanking.create({
      data: { tag, kind: "SPOT", placeName: tag, famous: isFamousSpotTag(tag), createdById: session.user.id },
    });
  }

  await prisma.entry.update({
    where: { id: entry.id },
    data: { spotTag: tag, spot: entry.spot || tag },
  });
  if (!athlete.hashtags.includes(tag)) {
    await prisma.athlete.update({ where: { id: athlete.id }, data: { hashtags: [...athlete.hashtags, tag] } });
  }
  revalidatePath("/my-waves");
  revalidatePath("/");
  revalidatePath(`/hashboards/${tag}`);
  return { ok: true, tag };
}
