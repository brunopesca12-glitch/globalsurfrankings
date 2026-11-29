import { prisma } from "@/lib/db";
import {
  JUDGE_ACCESS_DEDUP_MS,
  judgeAccessLogData,
  judgeAccessSecret,
  shouldRecordJudgeAccess,
} from "@/lib/judge-access-log";

/** At most one row per judge and entry inside the dedup window. */
export async function recordJudgeMinorAccess(userId: string, entryId: string, now = new Date()): Promise<"logged" | "deduped" | "refused"> {
  const secret = judgeAccessSecret();
  if (!secret) return "refused";
  const since = new Date(now.getTime() - JUDGE_ACCESS_DEDUP_MS);
  const recent = await prisma.judgeMinorVideoAccess.findFirst({
    where: { userId, entryId, createdAt: { gte: since } },
    select: { createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  if (recent && !shouldRecordJudgeAccess(recent.createdAt, now)) return "deduped";
  await prisma.judgeMinorVideoAccess.create({ data: judgeAccessLogData(userId, entryId, now, secret) });
  return "logged";
}
