import { cache } from "react";
import type { CategoryCode, Sex } from "@prisma/client";
import { SEASON_SLUGS } from "@/lib/catalogue";
import { ageBand, saoPauloToday } from "@/lib/age";
import { categoryFor, parseDateOnly } from "@/lib/category";
import { prisma } from "@/lib/db";
import { placementPoints } from "@/lib/points";
import { seasonRankingTotals, type SeasonScoreInput } from "@/lib/season-rank";
import { entryVintage, SEASON_ONE } from "@/lib/seasons";
import { upperAthleteIds, type ContestSlot } from "@/lib/tribunal";

export type ContextAthlete = {
  id: string;
  userId: string;
  sex: Sex;
  category: CategoryCode;
};

export type JudgeContext = {
  seasonId: string | null;
  athletes: ContextAthlete[];
  upperAthleteIds: Set<string>;
  enteredAthleteIds: Set<string>;
  entryContests: Map<string, ContestSlot[]>;
};

export const loadJudgeContext = cache(async (): Promise<JudgeContext> => {
  // December uses the preseason row. Season One stays the pool from 1 January.
  const season = await prisma.season.findUnique({ where: { vintage: entryVintage(saoPauloToday()) } });
  const ageAsOf = season?.ageAsOf ?? parseDateOnly(SEASON_ONE.ageAsOf)!;
  if (!season) {
    return {
      seasonId: null,
      athletes: [],
      upperAthleteIds: new Set(),
      enteredAthleteIds: new Set(),
      entryContests: new Map(),
    };
  }

  const [athletes, entries] = await Promise.all([
    prisma.athlete.findMany({
      select: { id: true, userId: true, sex: true, birthDate: true },
    }),
    prisma.entry.findMany({
      where: { seasonId: season.id },
      select: {
        athleteId: true,
        category: true,
        sex: true,
        themeId: true,
        isoYear: true,
        isoWeek: true,
        theme: { select: { slug: true } },
        placement: { select: { place: true } },
      },
    }),
  ]);

  const profiles: ContextAthlete[] = athletes.map((athlete) => ({
    id: athlete.id,
    userId: athlete.userId,
    sex: athlete.sex,
    category: categoryFor(athlete.birthDate, ageAsOf),
  }));

  const enteredAthleteIds = new Set<string>();
  const entryContests = new Map<string, ContestSlot[]>();
  const field = new Map<string, number>();
  const scored = new Map<string, SeasonScoreInput[]>();

  for (const entry of entries) {
    enteredAthleteIds.add(entry.athleteId);
    const slots = entryContests.get(entry.athleteId) ?? [];
    slots.push({ themeId: entry.themeId, category: entry.category, sex: entry.sex });
    entryContests.set(entry.athleteId, slots);
    const fieldKey = `${entry.themeId}:${entry.category}:${entry.sex}`;
    field.set(fieldKey, (field.get(fieldKey) ?? 0) + 1);
  }

  for (const entry of entries) {
    if (!entry.placement || !SEASON_SLUGS.includes(entry.theme.slug)) continue;
    const contest = `${entry.theme.slug}:${entry.category}:${entry.sex}`;
    const entrants = field.get(`${entry.themeId}:${entry.category}:${entry.sex}`) ?? 0;
    const list = scored.get(contest) ?? [];
    list.push({
      athleteId: entry.athleteId,
      isoYear: entry.isoYear,
      isoWeek: entry.isoWeek,
      modalityKey: entry.theme.slug,
      points: placementPoints(entry.placement.place, entrants),
    });
    scored.set(contest, list);
  }

  const today = saoPauloToday();
  const minorAthleteIds = new Set(
    athletes
      .filter((athlete) => {
        const band = ageBand(athlete.birthDate.toISOString().slice(0, 10), today);
        return band != null && band !== "18+";
      })
      .map((athlete) => athlete.id),
  );
  const editions = [...scored.values()].map((rows) =>
    [...seasonRankingTotals(rows).entries()]
      .filter(([athleteId]) => !minorAthleteIds.has(athleteId))
      .map(([athleteId, total]) => ({ athleteId, points: total.points })),
  );

  return {
    seasonId: season.id,
    athletes: profiles,
    upperAthleteIds: new Set(upperAthleteIds(editions)),
    enteredAthleteIds,
    entryContests,
  };
});
