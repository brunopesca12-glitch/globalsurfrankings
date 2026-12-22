import type { CategoryCode, Sex, VerificationTier } from "@prisma/client";
import { DEMO_THEME_SLUG, SEASON_SLUGS, modalityWeight } from "@/lib/catalogue";
import { CURRENT_CATEGORY_CODES, placedAthleteCount } from "@/lib/comparison";
import { prisma } from "@/lib/db";
import { submissionWeek } from "@/lib/iso-week";
import { deriveLeaderboard } from "@/lib/leaderboard";
import type { College } from "@/lib/median";
import { seasonRankingTotals, seasonTiebreaks, type SeasonScoreInput } from "@/lib/season-rank";
import { pointsForWave } from "@/lib/weekly-standings";
import { athleteAccess } from "@/lib/minor-privacy";
import { isPublicSubrankingTag } from "@/lib/reserved-subranking-tags";
import { loadHeldSubmissionIds } from "@/lib/entry-hold";
import { PRESEASON, SEASON_ONE, SEASON_ONE_OPENS_AT } from "@/lib/seasons";
import { showPreseasonRanking } from "@/lib/staging-ranking-view";

export async function getEditionBoard(slug: string, category: CategoryCode, sex: Sex) {
  const theme = await prisma.theme.findFirst({
    where: { slug, season: { vintage: SEASON_ONE.vintage } },
  });
  if (!theme) return null;

  const entries = await prisma.entry.findMany({
    where: {
      themeId: theme.id,
      category,
      sex,
      status: { in: ["SUBMITTED", "PLACED"] },
      voidedAt: null,
      createdAt: { gte: SEASON_ONE_OPENS_AT },
      athlete: { user: { accountStatus: "ACTIVE" } },
    },
    include: {
      athlete: { include: { user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } } } },
      placement: true,
    },
    orderBy: { createdAt: "asc" },
  });
  const held = await loadHeldSubmissionIds(
    prisma,
    entries.map((entry) => entry.athlete.userId),
  );
  const visible = entries.filter((entry) => !held.has(entry.id));

  const entrants = visible.length;
  const weeklyEntrants = new Map<string, number>();
  for (const entry of visible) {
    if (!entry.placement || entry.weeklyPlace == null) continue;
    const key = `${entry.isoYear}:${entry.isoWeek}`;
    weeklyEntrants.set(key, (weeklyEntrants.get(key) ?? 0) + 1);
  }
  const placedAthletes = placedAthleteCount(
    entries.map((entry) => ({ athleteId: entry.athleteId, placed: entry.placement != null })),
  );
  const verdicts = await collegeVerdictMap(visible.filter((entry) => entry.placement).map((entry) => entry.id));
  const placed = visible
    .filter((entry) => entry.placement)
    .sort((a, b) => a.placement!.place - b.placement!.place)
    .map((entry) => ({
      entryId: entry.id,
      place: entry.placement!.place,
      points: pointsForWave({
        weeklyPlace: entry.weeklyPlace,
        boardPlace: entry.placement!.place,
        weeklyEntrants: weeklyEntrants.get(`${entry.isoYear}:${entry.isoWeek}`) ?? 0,
        boardEntrants: entrants,
      }),
      videoUrl: entry.videoUrl,
      spot: entry.spot,
      environment: entry.environment,
      athlete: entry.athlete,
      verdicts: verdicts.get(entry.id) ?? [],
    }));

  const pending = visible.filter((entry) => !entry.placement);
  return { theme, entrants, placedAthletes, placed, pending };
}

export type RankingRow = {
  athleteId: string;
  displayName: string;
  slug: string;
  verification: VerificationTier;
  /** Null until a real verification check is recorded. The tier alone is not a badge. */
  verifiedAt: Date | null;
  city: string | null;
  /** ISO 3166-1 alpha-2. Used by the Country filter on Home and `/rankings/[slug]`. */
  country?: string | null;
  hashtags: string[];
  points: number;
  results: number;
  /** Art. 20. Weeks this athlete won inside the ranking. */
  weeklyWins?: number;
  /** Best (lowest) weekly place of the year. */
  bestResultant?: number | null;
  /** Weeks with a scored wave, including weeks that do not count toward the ten. */
  activeWeeks?: number;
  /** False while the athlete is under 18. The nickname still ranks. */
  publicProfile: boolean;
  /** The athlete's best-placed wave in this ranking, for its clip. Null when the profile is private. */
  clipEntryId: string | null;
};

export function pointsForAthlete(
  editions: Map<string, Map<string, RankingRow>>,
  athleteId: string,
): number {
  let total = 0;
  for (const [key, bucket] of editions) {
    const row = bucket.get(athleteId);
    if (!row) continue;
    const slug = key.split(":")[0] ?? "";
    total += row.points * modalityWeight(slug);
  }
  return Math.round(total * 100) / 100;
}

export async function getSeasonRankings() {
  // Staging-only preseason view; with the flag absent this is the official Season One table.
  const preseason = showPreseasonRanking();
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
    include: {
      athlete: { include: { user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } } } },
      placement: true,
      theme: { select: { slug: true } },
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

  const scored = new Map<string, SeasonScoreInput[]>();
  const identity = new Map<string, Omit<RankingRow, "points" | "results" | "clipEntryId">>();
  const bestWave = new Map<string, { entryId: string; place: number }>();
  for (const entry of visible) {
    if (!entry.placement) continue;
    const contestKey = `${entry.theme.slug}:${entry.category}:${entry.sex}`;
    const boardKey = `${entry.themeId}:${entry.category}:${entry.sex}`;
    const entrants = field.get(boardKey) ?? 0;
    const list = scored.get(contestKey) ?? [];
    list.push({
      athleteId: entry.athleteId,
      isoYear: entry.isoYear,
      isoWeek: entry.isoWeek,
      modalityKey: entry.theme.slug,
      weeklyPlace: entry.weeklyPlace,
      points: pointsForWave({
        weeklyPlace: entry.weeklyPlace,
        boardPlace: entry.placement.place,
        weeklyEntrants: weeklyField.get(`${boardKey}:${entry.isoYear}:${entry.isoWeek}`) ?? 0,
        boardEntrants: entrants,
      }),
    });
    scored.set(contestKey, list);
    const waveKey = `${contestKey}:${entry.athleteId}`;
    const standing = entry.weeklyPlace ?? entry.placement.place;
    const best = bestWave.get(waveKey);
    if (!best || standing < best.place) {
      bestWave.set(waveKey, { entryId: entry.id, place: standing });
    }
    if (!identity.has(entry.athleteId)) {
      identity.set(entry.athleteId, {
        athleteId: entry.athleteId,
        displayName: entry.athlete.displayName,
        slug: entry.athlete.slug,
        verification: entry.athlete.verification,
        verifiedAt: entry.athlete.verifiedAt,
        city: entry.athlete.city,
        country: entry.athlete.country,
        hashtags: entry.athlete.hashtags,
        publicProfile: athleteAccess({
          birthDate: entry.athlete.birthDate,
          accountStatus: entry.athlete.user.accountStatus,
          signedUpMinor: entry.athlete.user.signedUpMinor,
          publicOptIn: entry.athlete.user.publicOptIn,
        }).publicProfile,
      });
    }
  }

  const editions = new Map<string, Map<string, RankingRow>>();
  for (const [editionKey, rows] of scored) {
    const bucket = new Map<string, RankingRow>();
    const breaks = seasonTiebreaks(rows);
    for (const [athleteId, total] of seasonRankingTotals(rows)) {
      const row = identity.get(athleteId);
      if (!row) continue;
      const clipEntryId = row.publicProfile ? (bestWave.get(`${editionKey}:${athleteId}`)?.entryId ?? null) : null;
      const tie = breaks.get(athleteId);
      bucket.set(athleteId, {
        ...row,
        points: total.points,
        results: total.results,
        weeklyWins: tie?.weeklyWins ?? 0,
        bestResultant: tie?.bestResultant ?? null,
        activeWeeks: tie?.activeWeeks ?? 0,
        clipEntryId,
      });
    }
    editions.set(editionKey, bucket);
  }

  return editions;
}

export async function getHomeRankings() {
  const editions = await getSeasonRankings();
  const week = submissionWeek(new Date());
  const wavesThisWeek = await prisma.entry.count({
    where: {
      season: { vintage: SEASON_ONE.vintage, countsForRanking: true },
      createdAt: { gte: SEASON_ONE_OPENS_AT },
      isoYear: week.isoYear,
      isoWeek: week.isoWeek,
    },
  });
  return { editions, week, wavesThisWeek };
}

export async function getHashtagBoard(tag: string, category: CategoryCode, sex: Sex) {
  const board = await getEditionBoard(DEMO_THEME_SLUG, category, sex);
  if (!board) return null;
  const derived = deriveLeaderboard(
    board.placed.map((row) => ({
      athleteId: row.athlete.id,
      place: row.place,
      hashtags: row.athlete.hashtags,
    })),
    tag,
  );
  const byId = new Map(board.placed.map((row) => [row.athlete.id, row]));
  return {
    theme: board.theme,
    entrants: board.entrants,
    placedAthletes: board.placedAthletes,
    rows: derived.map((row) => ({ ...row, athlete: byId.get(row.athleteId)!.athlete, points: byId.get(row.athleteId)!.points })),
  };
}

/** Only the seven Season One titles and the four current divisions are shown. */
const CURRENT_ENTRY = {
  theme: { slug: { in: [...SEASON_SLUGS] } },
  category: { in: [...CURRENT_CATEGORY_CODES] as CategoryCode[] },
};

export async function listVideos() {
  const rows = await prisma.entry.findMany({
    where: {
      status: "PLACED",
      season: { vintage: SEASON_ONE.vintage, countsForRanking: true },
      createdAt: { gte: SEASON_ONE_OPENS_AT },
      ...CURRENT_ENTRY,
      athlete: { user: { accountStatus: "ACTIVE" } },
    },
    include: {
      athlete: { include: { user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } } } },
      theme: true,
      placement: true,
    },
    orderBy: { createdAt: "desc" },
  });
  return rows.filter((row) => {
    const access = athleteAccess({
      birthDate: row.athlete.birthDate,
      accountStatus: row.athlete.user.accountStatus,
      signedUpMinor: row.athlete.user.signedUpMinor,
      publicOptIn: row.athlete.user.publicOptIn,
    });
    return access.publicVideo;
  });
}

export async function collegeVerdictMap(entryIds: string[]) {
  const map = new Map<string, { college: College; place: number | null }[]>();
  if (entryIds.length === 0) return map;
  const rows = await prisma.collegeVerdict.findMany({
    where: { entryId: { in: entryIds } },
    select: { entryId: true, college: true, place: true },
  });
  for (const row of rows) {
    const list = map.get(row.entryId) ?? [];
    list.push({ college: row.college, place: row.place });
    map.set(row.entryId, list);
  }
  return map;
}

const WAVE_PAGE_INCLUDE = { athlete: true, theme: true, placement: true, media: { select: { envelopedPath: true } } } as const;

export async function getVideo(id: string) {
  return prisma.entry.findFirst({
    where: { id, status: "PLACED", ...CURRENT_ENTRY },
    include: WAVE_PAGE_INCLUDE,
  });
}

/** The owner's own wave, including one that has not been judged yet. Visitors still use getVideo. */
export async function getWaveForOwner(id: string) {
  return prisma.entry.findFirst({
    where: { id, status: { in: ["SUBMITTED", "PLACED"] }, ...CURRENT_ENTRY },
    include: WAVE_PAGE_INCLUDE,
  });
}

/** Every public sub-ranking with how many public athletes carry its tag (Bruno 09/12 16:00: "mais populares com o número de participantes"). */
export async function listHashtagCounts(): Promise<{ tag: string; participants: number }[]> {
  const athletes = await prisma.athlete.findMany({
    select: {
      hashtags: true,
      birthDate: true,
      user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
    },
  });
  const counts = new Map<string, number>();
  for (const athlete of athletes) {
    const access = athleteAccess({
      birthDate: athlete.birthDate,
      accountStatus: athlete.user.accountStatus,
      signedUpMinor: athlete.user.signedUpMinor,
      publicOptIn: athlete.user.publicOptIn,
    });
    if (!access.publicProfile) continue;
    for (const tag of new Set(athlete.hashtags)) {
      if (!isPublicSubrankingTag(tag)) continue;
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts.entries()].map(([tag, participants]) => ({ tag, participants })).sort((a, b) => a.tag.localeCompare(b.tag));
}

export async function listHashtags() {
  return (await listHashtagCounts()).map((item) => item.tag).sort();
}

export async function getAthleteByUser(userId: string) {
  return prisma.athlete.findUnique({
    where: { userId },
    include: {
      entries: {
        where: CURRENT_ENTRY,
        include: { theme: true, placement: true },
        orderBy: { createdAt: "desc" },
      },
    },
  });
}

export async function getPublicAthlete(slug: string) {
  return prisma.athlete.findUnique({
    where: { slug },
    include: {
      entries: {
        where: { status: "PLACED", ...CURRENT_ENTRY },
        include: { theme: true, placement: true },
        orderBy: { createdAt: "desc" },
      },
    },
  });
}
