import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { judgeAccessLogData } from "@/lib/judge-access-hmac";
import { judgeAccessSecret, judgeAccessWindowStart } from "@/lib/judge-access-policy";

/** At most one row per judge and entry inside a 30-minute bucket. The unique key closes the race. */
export async function recordJudgeMinorAccess(userId: string, entryId: string, now = new Date()): Promise<"logged" | "deduped" | "refused"> {
  const secret = judgeAccessSecret();
  if (!secret) return "refused";
  const windowStart = judgeAccessWindowStart(now);
  const recent = await prisma.judgeMinorVideoAccess.findFirst({
    where: { userId, entryId, windowStart },
    select: { id: true },
  });
  if (recent) return "deduped";
  try {
    await prisma.judgeMinorVideoAccess.create({ data: judgeAccessLogData(userId, entryId, now, secret) });
    return "logged";
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return "deduped";
    throw error;
  }
}
