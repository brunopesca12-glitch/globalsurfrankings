"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listHashtags } from "@/lib/data";
import { athleteAccess } from "@/lib/minor-privacy";
import { planSubRankingCreate, withSubRanking } from "@/lib/subranking-create";
import { cleanPicks, mergePicks } from "@/lib/subranking-picks";
import { selfRetagBlocked } from "@/lib/subranking-removal-store";
import { getAthleteByUser } from "@/lib/data";
import { readRankingDivision } from "@/lib/ranking-divisions";
import { loadSubRankingPanel, type SubRankingPanel } from "@/lib/subranking-board";
import { isPublicSubrankingTag } from "@/lib/reserved-subranking-tags";
import { normalizeHashtag } from "@/lib/leaderboard";
import { famousSpotPlaceName } from "@/lib/subranking-kinds";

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

export type CreateSubRankingResult =
  | { ok: true; tag: string; created: boolean; picks: string[] }
  | { ok: false; error: "empty" | "short" | "long" | "reserved" | "signIn" | "noProfile" | "full" | "failed" | "removed" };

/**
 * Bruno 10/12 11:01–11:12: any user can create a sub-ranking. The name is compared with the existing ones again here
 * (the browser's copy of the list may be stale): an existing name is joined, never duplicated; a similar-but-different
 * name never blocks. The creator carries the tag on the profile, so it is visible to everyone from that moment, and it
 * is added to the creator's Sub-rankings page. Only an adult athlete with a public profile carries tags
 * (the profile form clears hashtags for everyone else), so nobody else can create one.
 */
export async function createSubRanking(raw: unknown, kindRaw?: unknown): Promise<CreateSubRankingResult> {
  const session = await auth().catch(() => null);
  const userId = session?.user?.id;
  if (!userId) return { ok: false, error: "signIn" };
  try {
    const athlete = await prisma.athlete.findUnique({
      where: { userId },
      select: {
        id: true,
        hashtags: true,
        birthDate: true,
        user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
      },
    });
    if (!athlete) return { ok: false, error: "noProfile" };
    const access = athleteAccess({
      birthDate: athlete.birthDate,
      accountStatus: athlete.user.accountStatus,
      signedUpMinor: athlete.user.signedUpMinor,
      publicOptIn: athlete.user.publicOptIn,
    });
    if (!access.publicProfile) return { ok: false, error: "noProfile" };

    const plan = planSubRankingCreate(await listHashtags(), typeof raw === "string" ? raw : "");
    if (plan.kind === "invalid") return { ok: false, error: plan.reason };
    if ((await selfRetagBlocked(athlete.id, [plan.tag])).length > 0) return { ok: false, error: "removed" };
    const kind = kindRaw === "SPOT" || kindRaw === "CREW" ? kindRaw : "CREW";
    const existing = await prisma.subRanking.findUnique({ where: { tag: plan.tag } });
    if (!existing && plan.kind === "new") {
      await prisma.subRanking.create({
        data: {
          tag: plan.tag,
          kind,
          placeName: kind === "SPOT" ? plan.tag : "",
          famous: false,
          createdById: userId,
        },
      });
    }
    const own = withSubRanking(athlete.hashtags, plan.tag);
    if (!own) return { ok: false, error: "full" };
    if (own.length !== athlete.hashtags.length) {
      await prisma.athlete.update({ where: { id: athlete.id }, data: { hashtags: own } });
    }
    const row = await prisma.subRankingPick.findUnique({ where: { userId } });
    const picks = cleanPicks([...(await listHashtags()), plan.tag], [...(row?.tags ?? []), plan.tag]);
    await prisma.subRankingPick.upsert({ where: { userId }, create: { userId, tags: picks }, update: { tags: picks } });
    revalidatePath("/");
    revalidatePath("/hashboards");
    revalidatePath("/pt/hashboards");
    revalidatePath(`/hashboards/${plan.tag}`);
    return { ok: true, tag: plan.tag, created: plan.kind === "new", picks };
  } catch {
    return { ok: false, error: "failed" };
  }
}

/** Direct Join on a Crew page or the home Sub-rankings panel. */
export async function joinCrew(raw: unknown): Promise<CreateSubRankingResult> {
  return createSubRanking(raw, "CREW");
}

/** Reload one home panel when the division selector changes. */
export async function loadHomeSubRankingPanel(tagRaw: unknown, divisionRaw: unknown): Promise<SubRankingPanel | null> {
  const tag = normalizeHashtag(typeof tagRaw === "string" ? tagRaw : "");
  if (!tag || !isPublicSubrankingTag(tag)) return null;
  const stored = await prisma.subRanking.findUnique({ where: { tag } }).catch(() => null);
  const kind = stored?.kind ?? (famousSpotPlaceName(tag) ? "SPOT" : "CREW");
  const division = readRankingDivision(typeof divisionRaw === "string" ? divisionRaw : undefined);
  const session = await auth().catch(() => null);
  const athlete = session?.user?.id ? await getAthleteByUser(session.user.id).catch(() => null) : null;
  const member = Boolean(athlete?.hashtags.some((item) => normalizeHashtag(item) === tag));
  return loadSubRankingPanel({
    tag,
    kind,
    category: division.category,
    sex: division.sex,
    viewerId: athlete?.id ?? null,
    member,
  });
}
