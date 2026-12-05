import { cache } from "react";
import { prisma } from "@/lib/db";

/**
 * The judge's own user row with seats and athlete, read ONCE per request render.
 * The judge layout, /judge/ballot and the queue (`ensureWeeklyQueue` → `readJudgeSession`)
 * each read this same row; React `cache` shares one round trip between them.
 * Same fields every caller used before (all scalars + seats + athlete id/birthDate).
 * Outside a React render (server actions) `cache` does not memoize, so an action always
 * reads fresh.
 */
export const judgeUser = cache(async (userId: string) =>
  prisma.user.findUnique({
    where: { id: userId },
    include: { seats: true, athlete: { select: { id: true, birthDate: true } } },
  }),
);
