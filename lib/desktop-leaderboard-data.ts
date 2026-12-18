import { SEASON_SLUGS } from "@/lib/catalogue";
import { prisma } from "@/lib/db";
import type { WeekPoint } from "@/lib/desktop-leaderboard";
import { loadHeldSubmissionIds } from "@/lib/entry-hold";
import { seasonWeekNumber } from "@/lib/nomenclature";
import { PRESEASON, SEASON_ONE, SEASON_ONE_OPENS_AT } from "@/lib/seasons";
import { showPreseasonRanking } from "@/lib/staging-ranking-view";
import { pointsForWave } from "@/lib/weekly-standings";

/** Per-week points for the modality tabs. A read failure leaves the week columns empty. */
export async function loadLeaderboardWeekPoints(): Promise<WeekPoint[]> {
  try {
    const preseason = showPreseasonRanking();
    const startsOn = preseason ? PRESEASON.startsOn : SEASON_ONE.startsOn;
    const entries = await prisma.entry.findMany({
      where: {
        ...(preseason
          ? { season: { vintage: PRESEASON.vintage } }
          : { season: { vintage: SEASON_ONE.vintage, countsForRanking: true }, createdAt: { gte: SEASON_ONE_OPENS_AT } }),
        status: { in: ["SUBMITTED", "PLACED"] },
        voidedAt: null,
        theme: { slug: { in: [...SEASON_SLUGS] } },
        athlete: { user: { accountStatus: "ACTIVE" } },
      },
      select: {
        id: true,
        athleteId: true,
        isoYear: true,
        isoWeek: true,
        weeklyPlace: true,
        themeId: true,
        category: true,
        sex: true,
        theme: { select: { slug: true } },
        placement: { select: { place: true } },
        athlete: { select: { userId: true } },
      },
    });
    const held = await loadHeldSubmissionIds(
      prisma,
      entries.map((entry) => entry.athlete.userId),
    );
    const visible = entries.filter((entry) => !held.has(entry.id));
    const field = new Map<string, number>();
    const weeklyField = new Map<string, number>();
    for (const entry of visible) {
      const key = `${entry.themeId}:${entry.category}:${entry.sex}`;
      field.set(key, (field.get(key) ?? 0) + 1);
      if (entry.placement && entry.weeklyPlace != null) {
        const week = `${key}:${entry.isoYear}:${entry.isoWeek}`;
        weeklyField.set(week, (weeklyField.get(week) ?? 0) + 1);
      }
    }
    const summed = new Map<string, WeekPoint>();
    for (const entry of visible) {
      if (!entry.placement) continue;
      const boardKey = `${entry.themeId}:${entry.category}:${entry.sex}`;
      const week = seasonWeekNumber(entry.isoYear, entry.isoWeek, startsOn);
      if (week < 1) continue;
      const points = pointsForWave({
        weeklyPlace: entry.weeklyPlace,
        boardPlace: entry.placement.place,
        weeklyEntrants: weeklyField.get(`${boardKey}:${entry.isoYear}:${entry.isoWeek}`) ?? 0,
        boardEntrants: field.get(boardKey) ?? 0,
      });
      const id = `${entry.athleteId}:${entry.theme.slug}:${week}`;
      const seen = summed.get(id);
      summed.set(id, {
        athleteId: entry.athleteId,
        modality: entry.theme.slug,
        week,
        points: Math.round(((seen?.points ?? 0) + points) * 100) / 100,
      });
    }
    return [...summed.values()];
  } catch {
    return [];
  }
}
