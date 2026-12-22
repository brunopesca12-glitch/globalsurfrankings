import type { Prisma } from "@prisma/client";
import { SEASON_SLUGS } from "@/lib/catalogue";
import { CURRENT_CATEGORY_CODES } from "@/lib/comparison";
import { judgingWeek } from "@/lib/iso-week";
import { prisma } from "@/lib/db";
import { appNow } from "@/lib/qa-clock";

/**
 * The header badge needs one number: how many waves this judge can place now.
 * It must not open ballots. Drawing and the weekly transaction stay on the
 * judging screens (`ensureWeeklyQueue` on /judge/ballot, /judge/welcome, /enter),
 * so a page that only shows the header costs one round trip, not ~25.
 *
 * Same rules as the open list in `readJudgeSession`: OPEN ballot, wave still
 * SUBMITTED, wave in the judging week open now or a carried-over wave from an
 * earlier week (QUORUM / DUTY / REVIEW), current modality and division.
 * A minor's wave counts the same way as an adult's. Guardian consent does not hide it.
 */
export function headerOpenBallotWhere(userId: string, now: Date): Prisma.BallotWhereInput {
  const week = judgingWeek(now);
  return {
    userId,
    status: "OPEN",
    entry: {
      status: "SUBMITTED",
      reviewStatus: "CLEAR",
      category: { in: [...CURRENT_CATEGORY_CODES] },
      theme: { slug: { in: [...SEASON_SLUGS] } },
      OR: [
        { isoYear: week.isoYear, isoWeek: week.isoWeek },
        {
          holdReason: { in: ["QUORUM", "DUTY", "REVIEW"] },
          OR: [{ isoYear: { lt: week.isoYear } }, { isoYear: week.isoYear, isoWeek: { lt: week.isoWeek } }],
        },
      ],
    },
  };
}

export async function headerJudgeCount(userId: string, now: Date = appNow()): Promise<number> {
  return prisma.ballot.count({ where: headerOpenBallotWhere(userId, now) });
}
