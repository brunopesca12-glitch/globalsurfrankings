import { prisma } from "@/lib/db";
import { eyeBadges, eyeLevel, eyeScore, dailyStreak, saoPauloDate, streakView, weeklyStreak, type Badge, type EyeLevel } from "@/lib/eye";
import { athleteAccess } from "@/lib/minor-privacy";

export type EyeSnapshot = {
  score: number;
  level: EyeLevel;
  daily: number;
  weekly: number;
  freezes: number;
  badges: Badge[];
  calibrations: number;
  calibrationHits: number;
  streaksOpen: boolean;
};

function dateOnly(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

export async function touchEyeDay(
  userId: string,
  patch: { duels?: number; calibrations?: number; calibrationHits?: number },
  now = new Date(),
) {
  const day = dateOnly(saoPauloDate(now));
  await prisma.eyeDay.upsert({
    where: { userId_day: { userId, day } },
    create: {
      userId,
      day,
      duels: patch.duels ?? 0,
      calibrations: patch.calibrations ?? 0,
      calibrationHits: patch.calibrationHits ?? 0,
    },
    update: {
      duels: { increment: patch.duels ?? 0 },
      calibrations: { increment: patch.calibrations ?? 0 },
      calibrationHits: { increment: patch.calibrationHits ?? 0 },
    },
  });
}

export async function loadEyeSnapshot(
  userId: string,
  meanDeviation: number | null,
  verdicts: number,
  now = new Date(),
): Promise<EyeSnapshot> {
  const rows = await prisma.eyeDay.findMany({
    where: { userId },
    select: { day: true, duels: true, calibrations: true, calibrationHits: true },
  });
  const days = rows.map((row) => row.day.toISOString().slice(0, 10));
  const today = saoPauloDate(now);
  const streak = dailyStreak(days, today);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      birthDate: true,
      accountStatus: true,
      signedUpMinor: true,
      publicOptIn: true,
      athlete: { select: { birthDate: true } },
    },
  });
  const access = athleteAccess(
    {
      birthDate: user?.athlete?.birthDate ?? user?.birthDate ?? null,
      accountStatus: user?.accountStatus ?? "ACTIVE",
      signedUpMinor: user?.signedUpMinor ?? false,
      publicOptIn: user?.publicOptIn ?? false,
    },
    now,
  );
  const streaks = streakView({
    band: access.band,
    daily: streak.streak,
    weekly: weeklyStreak(days, today),
    freezes: streak.freezes,
  });
  let duels = 0;
  let calibrations = 0;
  let calibrationHits = 0;
  for (const row of rows) {
    duels += row.duels;
    calibrations += row.calibrations;
    calibrationHits += row.calibrationHits;
  }
  const score = eyeScore({ meanDeviation, calibrationHits, calibrations });
  return {
    score,
    level: eyeLevel(score),
    daily: streaks.daily,
    weekly: streaks.weekly,
    freezes: streaks.freezes,
    streaksOpen: streaks.open,
    badges: eyeBadges({
      duels,
      calibrations,
      calibrationHits,
      dailyStreak: streaks.daily,
      freezes: streaks.freezes,
      eye: score,
      verdicts,
    }),
    calibrations,
    calibrationHits,
  };
}
