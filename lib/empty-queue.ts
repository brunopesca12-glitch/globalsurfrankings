import { SEASON_SLUGS } from "@/lib/catalogue";
import { CURRENT_CATEGORY_CODES } from "@/lib/comparison";
import { prisma } from "@/lib/db";
import { saoPauloToday } from "@/lib/age";
import { classifyEmptyQueue, type EmptyQueueKind, type EmptyQueueWave } from "@/lib/insert-list";
import { MINOR_CONSENT_SELECT } from "@/lib/judgeable";
import { isEligibleForJudgeDraw } from "@/lib/judge-queue";
import { loadJudgeContext } from "@/lib/judge-context";
import { appNow } from "@/lib/qa-clock";
import { contestKey, forbiddenContests } from "@/lib/tribunal";

/**
 * Why this surfer's desk is empty. Reads the same eligibility check the draw uses.
 * It does not change who can judge, and it does not write a ballot.
 */
export async function loadEmptyQueueKind(userId: string): Promise<EmptyQueueKind> {
  const [user, ctx] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { athlete: { select: { id: true } } },
    }),
    loadJudgeContext(),
  ]);
  const now = appNow();
  const athleteId = user?.athlete?.id ?? null;
  const forbidden = forbiddenContests(athleteId, ctx.entryContests);
  if (!ctx.seasonId) return "none";

  const [submitted, ballots] = await Promise.all([
    prisma.entry.findMany({
      where: {
        seasonId: ctx.seasonId,
        status: "SUBMITTED",
        reviewStatus: "CLEAR",
        category: { in: [...CURRENT_CATEGORY_CODES] },
        theme: { slug: { in: [...SEASON_SLUGS] } },
      },
      select: {
        id: true,
        athleteId: true,
        category: true,
        sex: true,
        themeId: true,
        isoYear: true,
        isoWeek: true,
        holdReason: true,
        athlete: MINOR_CONSENT_SELECT,
      },
    }),
    prisma.ballot.findMany({
      where: { userId },
      select: { entryId: true },
    }),
  ]);

  const today = saoPauloToday();
  const heldIds = new Set(ballots.map((ballot) => ballot.entryId));
  const waves: EmptyQueueWave[] = [];
  for (const entry of submitted) {
    if (athleteId != null && entry.athleteId === athleteId) continue;
    const contest = contestKey({ themeId: entry.themeId, category: entry.category, sex: entry.sex });
    waves.push({
      eligible: isEligibleForJudgeDraw(entry, {
        now,
        today,
        heldIds,
        judgeAthleteId: athleteId,
        forbidden,
      }),
      sameContest: forbidden.has(contest),
      alreadyJudged: heldIds.has(entry.id),
    });
  }
  return classifyEmptyQueue(waves);
}
