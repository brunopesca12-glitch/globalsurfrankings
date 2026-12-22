import type { Prisma } from "@prisma/client";
import { appendEvent } from "@/lib/public-log/append";
import { prisma } from "@/lib/db";
import { normalizeHashtag } from "@/lib/leaderboard";
import { athleteAccess } from "@/lib/minor-privacy";
import { ageBand, saoPauloToday } from "@/lib/age";
import {
  blockedRetag,
  marksDropTheTag,
  removalCaseId,
  type RemovalPanelView,
} from "@/lib/subranking-removal";

type Tx = Prisma.TransactionClient;

const person = {
  id: true,
  userId: true,
  displayName: true,
  slug: true,
  hashtags: true,
  birthDate: true,
  user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
} as const;

type Person = Prisma.AthleteGetPayload<{ select: typeof person }>;

function isPublic(athlete: Pick<Person, "birthDate" | "user">): boolean {
  return athleteAccess({
    birthDate: athlete.birthDate,
    accountStatus: athlete.user.accountStatus,
    signedUpMinor: athlete.user.signedUpMinor,
    publicOptIn: athlete.user.publicOptIn,
  }).publicProfile;
}

function carries(athlete: Pick<Person, "hashtags" | "birthDate" | "user">, tag: string): boolean {
  return athlete.hashtags.includes(tag) && isPublic(athlete);
}

async function memberCount(tx: Tx, tag: string): Promise<number> {
  const rows = await tx.athlete.findMany({
    where: { hashtags: { has: tag } },
    select: { birthDate: true, hashtags: true, user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } } },
  });
  return rows.filter((row) => carries(row, tag)).length;
}

async function placedWave(db: Pick<Tx, "placement">, athleteId: string): Promise<boolean> {
  const count = await db.placement.count({
    where: { athleteId, entry: { status: "PLACED", season: { countsForRanking: true } } },
  });
  return count > 0;
}

async function lockTag(tx: Tx, tag: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`subranking:${tag}`})::bigint)`;
}

/** Tags in `submitted` that this athlete cannot put back while a removal stands. */
export async function selfRetagBlocked(athleteId: string, tags: readonly string[]): Promise<string[]> {
  const wanted = [...new Set(tags.filter(Boolean))];
  if (wanted.length === 0) return [];
  const rows = await prisma.subRankingRemoval.findMany({
    where: { athleteId, tag: { in: wanted }, restoredAt: null },
    select: { tag: true },
  });
  return blockedRetag(wanted, rows.map((row) => row.tag));
}

export type MarkResult = { ok: true; fell: boolean } | { ok: false; error: "sign-in" | "self" | "not-member" | "no-wave" | "no-right" | "target" | "already" };

/** Art. 22 §1. One mark per member per target. The tag falls when the threshold is met. */
export async function markDoesNotBelong(userId: string, tagRaw: string, targetAthleteId: string): Promise<MarkResult> {
  const tag = normalizeHashtag(tagRaw);
  if (!tag || !targetAthleteId) return { ok: false, error: "target" };
  return prisma.$transaction(async (tx) => {
    await lockTag(tx, tag);
    const marker = await tx.athlete.findUnique({ where: { userId }, select: person });
    if (!marker) return { ok: false, error: "not-member" };
    if (marker.id === targetAthleteId) return { ok: false, error: "self" };
    if (!carries(marker, tag)) return { ok: false, error: "not-member" };
    const banned = await tx.subRankingMarkingBan.findUnique({
      where: { tag_athleteId: { tag, athleteId: marker.id } },
      select: { id: true },
    });
    if (banned) return { ok: false, error: "no-right" };
    if (!(await placedWave(tx, marker.id))) return { ok: false, error: "no-wave" };
    const target = await tx.athlete.findUnique({ where: { id: targetAthleteId }, select: person });
    if (!target || !carries(target, tag)) return { ok: false, error: "target" };
    const existing = await tx.subRankingMark.findUnique({
      where: { tag_markerId_targetId: { tag, markerId: marker.id, targetId: target.id } },
    });
    if (existing && !existing.retiredAt) return { ok: false, error: "already" };
    if (existing) {
      await tx.subRankingMark.update({ where: { id: existing.id }, data: { retiredAt: null, createdAt: new Date() } });
    } else {
      await tx.subRankingMark.create({ data: { tag, markerId: marker.id, targetId: target.id } });
    }
    const members = await memberCount(tx, tag);
    const marks = await tx.subRankingMark.count({ where: { tag, targetId: target.id, retiredAt: null } });
    const fell = marksDropTheTag(members, marks);
    if (!fell) return { ok: true, fell: false };
    await tx.athlete.update({
      where: { id: target.id },
      data: { hashtags: target.hashtags.filter((item) => item !== tag) },
    });
    await tx.subRankingRemoval.upsert({
      where: { tag_athleteId: { tag, athleteId: target.id } },
      create: { tag, athleteId: target.id },
      update: {
        fallenAt: new Date(),
        restoredAt: null,
        decision: null,
        decidedAt: null,
        decidedById: null,
        appealRequestedAt: null,
        appealNote: "",
      },
    });
    return { ok: true, fell: true };
  });
}

export type AppealRequestResult = { ok: true; already: boolean } | { ok: false; error: "none" | "closed" };

/** Art. 22 §3. The removed athlete asks the Keeper for a review. */
export async function requestRemovalAppeal(userId: string, tagRaw: string, note: string): Promise<AppealRequestResult> {
  const tag = normalizeHashtag(tagRaw);
  const athlete = await prisma.athlete.findUnique({ where: { userId }, select: { id: true } });
  if (!athlete || !tag) return { ok: false, error: "none" };
  const removal = await prisma.subRankingRemoval.findUnique({ where: { tag_athleteId: { tag, athleteId: athlete.id } } });
  if (!removal || removal.restoredAt) return { ok: false, error: "none" };
  if (removal.decision) return { ok: false, error: "closed" };
  if (removal.appealRequestedAt) return { ok: true, already: true };
  const appealNote = note.trim().slice(0, 280);
  await prisma.subRankingRemoval.update({
    where: { id: removal.id },
    data: { appealRequestedAt: new Date(), appealNote },
  });
  return { ok: true, already: false };
}

export type AppealDecisionResult = { ok: true } | { ok: false; error: "not-keeper" | "own" | "none" | "closed" };

/**
 * Art. 22 §3 and Art. 41. Restoring the tag retires the marks that brought it down,
 * so the tag stays until a new set of marks meets the threshold. A bad-faith marker
 * can also lose the right to mark again.
 */
export async function decideRemovalAppeal(input: {
  keeperUserId: string;
  tagRaw: string;
  athleteId: string;
  outcome: "restore" | "uphold";
  badFaithAthleteIds: readonly string[];
}): Promise<AppealDecisionResult> {
  const tag = normalizeHashtag(input.tagRaw);
  if (!tag || !input.athleteId) return { ok: false, error: "none" };
  return prisma.$transaction(async (tx) => {
    await lockTag(tx, tag);
    const keeper = await tx.subRankingKeeper.findUnique({ where: { tag }, select: { userId: true } });
    if (!keeper || keeper.userId !== input.keeperUserId) return { ok: false, error: "not-keeper" };
    const keeperAthlete = await tx.athlete.findUnique({ where: { userId: input.keeperUserId }, select: { id: true } });
    if (keeperAthlete?.id === input.athleteId) return { ok: false, error: "own" };
    const removal = await tx.subRankingRemoval.findUnique({ where: { tag_athleteId: { tag, athleteId: input.athleteId } } });
    if (!removal || removal.restoredAt || !removal.appealRequestedAt) return { ok: false, error: "none" };
    if (removal.decision) return { ok: false, error: "closed" };
    const marks = await tx.subRankingMark.findMany({
      where: { tag, targetId: input.athleteId, retiredAt: null },
      select: { id: true, markerId: true },
    });
    const markerIds = marks.map((mark) => mark.markerId);
    const badFaith = [...new Set(input.badFaithAthleteIds.filter((id) => markerIds.includes(id)))];
    const now = new Date();
    if (input.outcome === "restore") {
      const athlete = await tx.athlete.findUnique({ where: { id: input.athleteId }, select: { hashtags: true } });
      if (!athlete) return { ok: false, error: "none" };
      const hashtags = athlete.hashtags.includes(tag) ? athlete.hashtags : [tag, ...athlete.hashtags];
      await tx.athlete.update({ where: { id: input.athleteId }, data: { hashtags } });
      if (marks.length > 0) {
        await tx.subRankingMark.updateMany({ where: { id: { in: marks.map((mark) => mark.id) } }, data: { retiredAt: now } });
      }
      if (badFaith.length > 0) {
        await tx.subRankingMarkingBan.createMany({
          data: badFaith.map((athleteId) => ({ tag, athleteId, revokedById: input.keeperUserId })),
          skipDuplicates: true,
        });
      }
      await tx.subRankingRemoval.update({
        where: { id: removal.id },
        data: { decision: "tag-restored", decidedAt: now, decidedById: input.keeperUserId, restoredAt: now },
      });
    } else {
      await tx.subRankingRemoval.update({
        where: { id: removal.id },
        data: { decision: "removal-upheld", decidedAt: now, decidedById: input.keeperUserId },
      });
    }
    await appendEvent(tx, "decision", {
      case: removalCaseId(tag, input.athleteId),
      decision: input.outcome === "restore" ? "tag-restored" : "removal-upheld",
      article: "22",
      keeper: input.keeperUserId,
      markers: markerIds,
      badFaith,
    });
    return { ok: true };
  });
}

export async function appointSubRankingKeeper(tagRaw: string, keeperUserId: string): Promise<{ ok: true } | { ok: false; error: "missing" }> {
  const tag = normalizeHashtag(tagRaw);
  if (!tag || !keeperUserId) return { ok: false, error: "missing" };
  const user = await prisma.user.findUnique({
    where: { id: keeperUserId },
    select: { id: true, birthDate: true, athlete: { select: { birthDate: true } } },
  });
  if (!user) return { ok: false, error: "missing" };
  const birth = user.athlete?.birthDate ?? user.birthDate;
  const birthIso = birth ? birth.toISOString().slice(0, 10) : "";
  if (!birthIso || ageBand(birthIso, saoPauloToday()) !== "18+") return { ok: false, error: "missing" };
  await prisma.subRankingKeeper.upsert({
    where: { tag },
    create: { tag, userId: keeperUserId },
    update: { userId: keeperUserId },
  });
  return { ok: true };
}

/** What the signed-in person can do on this sub-ranking. Null when the page has nothing to add. */
export async function loadRemovalPanel(userId: string, role: string, tagRaw: string): Promise<RemovalPanelView | null> {
  const tag = normalizeHashtag(tagRaw);
  if (!tag || !userId) return null;
  const [athlete, keeper, carriers] = await Promise.all([
    prisma.athlete.findUnique({ where: { userId }, select: person }),
    prisma.subRankingKeeper.findUnique({ where: { tag }, select: { userId: true } }),
    prisma.athlete.findMany({
      where: { hashtags: { has: tag } },
      select: person,
      orderBy: { displayName: "asc" },
    }),
  ]);
  const isKeeper = keeper?.userId === userId;
  const canAppoint = role === "ADMIN" && !isKeeper;
  const member = athlete != null && carries(athlete, tag);
  const removal = athlete
    ? await prisma.subRankingRemoval.findUnique({ where: { tag_athleteId: { tag, athleteId: athlete.id } } })
    : null;
  const fallen = removal && !removal.restoredAt
    ? { appeal: (removal.decision === "removal-upheld" ? "upheld" : removal.appealRequestedAt ? "pending" : "none") as "none" | "pending" | "upheld" }
    : null;
  const [banned, wave, ownMarks] = athlete
    ? await Promise.all([
        prisma.subRankingMarkingBan.findUnique({ where: { tag_athleteId: { tag, athleteId: athlete.id } }, select: { id: true } }),
        placedWave(prisma, athlete.id),
        prisma.subRankingMark.findMany({
          where: { tag, markerId: athlete.id, retiredAt: null },
          select: { targetId: true },
        }),
      ])
    : [null, false, [] as { targetId: string }[]];
  const marked = new Set(ownMarks.map((mark) => mark.targetId));
  const members = carriers
    .filter((row) => carries(row, tag) && row.id !== athlete?.id)
    .map((row) => ({ athleteId: row.id, displayName: row.displayName, slug: row.slug, marked: marked.has(row.id) }));
  let keeperView: RemovalPanelView["keeper"] = null;
  if (isKeeper) {
    const open = await prisma.subRankingRemoval.findMany({
      where: { tag, restoredAt: null, decision: null, appealRequestedAt: { not: null }, athleteId: { not: athlete?.id ?? "" } },
      include: { athlete: { select: { id: true, displayName: true, slug: true } } },
      orderBy: { appealRequestedAt: "asc" },
    });
    const targetIds = open.map((row) => row.athleteId);
    const marks = targetIds.length
      ? await prisma.subRankingMark.findMany({
          where: { tag, targetId: { in: targetIds }, retiredAt: null },
          include: { marker: { select: { id: true, displayName: true } } },
        })
      : [];
    keeperView = {
      appeals: open.map((row) => ({
        athleteId: row.athlete.id,
        displayName: row.athlete.displayName,
        slug: row.athlete.slug,
        note: row.appealNote,
        markers: marks
          .filter((mark) => mark.targetId === row.athleteId)
          .map((mark) => ({ athleteId: mark.marker.id, displayName: mark.marker.displayName })),
      })),
    };
  }
  const markingRightRevoked = Boolean(member && banned);
  const canMark = Boolean(member && !banned && wave);
  const needsWave = Boolean(member && !banned && !wave);
  if (!member && !fallen && !keeperView && !canAppoint) return null;
  return { tag, members: member ? members : [], canMark, member, markingRightRevoked, needsWave, fallen, keeper: keeperView, canAppoint };
}
