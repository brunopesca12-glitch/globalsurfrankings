import { modalityWeight, themeBySlug } from "@/lib/catalogue";
import { prisma } from "@/lib/db";
import { athleteAccess } from "@/lib/minor-privacy";
import { modalityButtonLabel } from "@/lib/nomenclature";
import { worldRanking } from "@/lib/ranking-columns";
import { getSeasonRankings } from "@/lib/data";
import { sharedSeasonPlaces } from "@/lib/season-rank";
import { judgingWeek } from "@/lib/iso-week";
import { seasonWeekNumber } from "@/lib/nomenclature";
import { SEASON_ONE } from "@/lib/seasons";
import { showPreseasonRanking } from "@/lib/staging-ranking-view";
import { PRESEASON } from "@/lib/seasons";
import {
  CREW_EXPLAINER,
  FAMOUS_SPOT_ACTIVITY_WAVES,
  FAMOUS_SPOTS,
  FEATURED_CREW_SLOTS,
  FEATURED_SPOT_SLOTS,
  famousSpotPlaceName,
  spotExplainer,
  type SubRankingKind,
} from "@/lib/subranking-kinds";
import { isPublicSubrankingTag } from "@/lib/reserved-subranking-tags";
import { normalizeHashtag } from "@/lib/leaderboard";

export type SubRankingListItem = {
  tag: string;
  kind: SubRankingKind;
  surfers: number;
  place: number | null;
  movement: number | null;
};

export type SubRankingPanelRow = {
  place: number;
  athleteId: string;
  name: string;
  slug: string;
  publicProfile: boolean;
  country: string | null;
  bestModality: string;
  waves: number;
  points: number;
  me: boolean;
};

export type SubRankingPanel = {
  tag: string;
  kind: SubRankingKind;
  placeName: string;
  explainer: string;
  surfers: number;
  viewerPlace: number | null;
  viewerMovement: number | null;
  rows: SubRankingPanelRow[];
  viewerRow: SubRankingPanelRow | null;
  member: boolean;
};

export type SubRankingsHomeData = {
  featuredSpots: SubRankingListItem[];
  featuredCrews: SubRankingListItem[];
  yoursSpots: SubRankingListItem[];
  yoursCrews: SubRankingListItem[];
  signedIn: boolean;
  hasMembership: boolean;
  panels: Record<string, SubRankingPanel>;
  defaultTag: string | null;
  viewerDivision: string;
  searchItems: SubRankingListItem[];
};

type WaveRow = {
  athleteId: string;
  themeSlug: string;
  points: number;
  isoYear: number;
  isoWeek: number;
  spotTag: string | null;
  category: string;
  sex: string;
  displayName: string;
  slug: string;
  country: string | null;
  publicProfile: boolean;
  hashtags: string[];
};

function lastClosedWeek(now = new Date()): { isoYear: number; isoWeek: number } {
  const current = judgingWeek(now);
  // Results publish Monday 12:00 UTC. Before that on Monday, last closed is the previous week.
  const utcDay = now.getUTCDay();
  const utcHour = now.getUTCHours();
  if (utcDay === 1 && utcHour < 12) {
    const prev = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return judgingWeek(prev);
  }
  if (utcDay === 1 && utcHour >= 12) {
    const prev = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return judgingWeek(prev);
  }
  // During the open week, last closed is the previous ISO week.
  const prev = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - ((utcDay + 6) % 7) - 1));
  void current;
  return judgingWeek(prev);
}

async function loadVisibleWaves(): Promise<WaveRow[]> {
  const preseason = showPreseasonRanking();
  const entries = await prisma.entry.findMany({
    where: {
      ...(preseason
        ? { season: { vintage: PRESEASON.vintage } }
        : { season: { vintage: SEASON_ONE.vintage, countsForRanking: true } }),
      voidedAt: null,
      status: "PLACED",
      athlete: { user: { accountStatus: "ACTIVE" } },
    },
    select: {
      athleteId: true,
      isoYear: true,
      isoWeek: true,
      weeklyPlace: true,
      spotTag: true,
      category: true,
      sex: true,
      theme: { select: { slug: true } },
      placement: { select: { place: true } },
      athlete: {
        select: {
          displayName: true,
          slug: true,
          country: true,
          hashtags: true,
          birthDate: true,
          user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
        },
      },
    },
  });
  const rows: WaveRow[] = [];
  for (const entry of entries) {
    if (!entry.placement) continue;
    const access = athleteAccess({
      birthDate: entry.athlete.birthDate,
      accountStatus: entry.athlete.user.accountStatus,
      signedUpMinor: entry.athlete.user.signedUpMinor,
      publicOptIn: entry.athlete.user.publicOptIn,
    });
    const place = entry.weeklyPlace ?? entry.placement.place;
    const points = place <= 0 ? 0 : place === 1 ? 1000 : 0;
    rows.push({
      athleteId: entry.athleteId,
      themeSlug: entry.theme.slug,
      points: entry.weeklyPlace != null ? weeklyPoints(entry.weeklyPlace) : weeklyPoints(entry.placement.place),
      isoYear: entry.isoYear,
      isoWeek: entry.isoWeek,
      spotTag: entry.spotTag,
      category: entry.category,
      sex: entry.sex,
      displayName: entry.athlete.displayName,
      slug: entry.athlete.slug,
      country: entry.athlete.country,
      publicProfile: access.publicProfile,
      hashtags: entry.athlete.hashtags,
    });
    void points;
  }
  return rows;
}

function weeklyPoints(place: number): number {
  const table = [1000, 571, 393, 321, 250, 179, 125, 89, 64, 43, 37, 32, 27, 23, 20, 17, 15, 13, 11, 9, 8, 7];
  if (place >= 1 && place <= table.length) return table[place - 1]!;
  if (place >= 23) return 5;
  return 0;
}

function seasonPointsFromWaves(waves: WaveRow[]): Map<string, { points: number; waves: number; bestModality: string; bestWeighted: number }> {
  const byAthleteModality = new Map<string, number[]>();
  const waveCount = new Map<string, number>();
  for (const wave of waves) {
    const key = `${wave.athleteId}:${wave.themeSlug}`;
    const list = byAthleteModality.get(key) ?? [];
    list.push(wave.points);
    byAthleteModality.set(key, list);
    waveCount.set(wave.athleteId, (waveCount.get(wave.athleteId) ?? 0) + 1);
  }
  const totals = new Map<string, { points: number; waves: number; bestModality: string; bestWeighted: number }>();
  for (const [key, scores] of byAthleteModality) {
    const [athleteId, themeSlug] = key.split(":") as [string, string];
    const bestTen = [...scores].sort((a, b) => b - a).slice(0, 10);
    const raw = bestTen.reduce((sum, value) => sum + value, 0);
    const weighted = Math.round(raw * modalityWeight(themeSlug) * 100) / 100;
    const seen = totals.get(athleteId) ?? { points: 0, waves: waveCount.get(athleteId) ?? 0, bestModality: themeSlug, bestWeighted: 0 };
    seen.points = Math.round((seen.points + weighted) * 100) / 100;
    if (weighted > seen.bestWeighted) {
      seen.bestWeighted = weighted;
      seen.bestModality = themeSlug;
    }
    totals.set(athleteId, seen);
  }
  return totals;
}

function rankAthletes(
  waves: WaveRow[],
  viewerId: string | null,
): SubRankingPanelRow[] {
  const identity = new Map<string, WaveRow>();
  for (const wave of waves) {
    if (!identity.has(wave.athleteId)) identity.set(wave.athleteId, wave);
  }
  const totals = seasonPointsFromWaves(waves);
  const ranked = [...totals.entries()]
    .map(([athleteId, total]) => {
      const who = identity.get(athleteId)!;
      return {
        athleteId,
        name: who.displayName,
        slug: who.slug,
        publicProfile: who.publicProfile,
        country: who.country,
        bestModality: modalityButtonLabel(total.bestModality, themeBySlug(total.bestModality)?.name ?? total.bestModality),
        waves: total.waves,
        points: total.points,
        me: viewerId === athleteId,
      };
    })
    .sort((a, b) => b.points - a.points || a.athleteId.localeCompare(b.athleteId));
  const places = sharedSeasonPlaces(ranked.map((row) => ({ ...row, results: row.waves })));
  return ranked.map((row, index) => ({ ...row, place: places[index] ?? index + 1 }));
}

async function crewRows(
  tag: string,
  category: string,
  sex: string,
  viewerId: string | null,
): Promise<SubRankingPanelRow[]> {
  const editions = await getSeasonRankings();
  const world = worldRanking(editions, category, sex).filter((row) =>
    row.hashtags.some((item) => normalizeHashtag(item) === tag),
  );
  const places = sharedSeasonPlaces(world);
  return world.map((row, index) => ({
    place: places[index] ?? index + 1,
    athleteId: row.athleteId,
    name: row.displayName,
    slug: row.slug,
    publicProfile: row.publicProfile,
    country: row.country ?? null,
    bestModality: "",
    waves: row.results,
    points: row.points,
    me: viewerId === row.athleteId,
  }));
}

async function bestModalityForCrew(athleteId: string, category: string, sex: string): Promise<string> {
  const editions = await getSeasonRankings();
  let best = "";
  let bestPoints = 0;
  for (const [key, bucket] of editions) {
    if (!key.endsWith(`:${category}:${sex}`)) continue;
    const slug = key.split(":")[0] ?? "";
    const points = (bucket.get(athleteId)?.points ?? 0) * modalityWeight(slug);
    if (points > bestPoints) {
      bestPoints = points;
      best = slug;
    }
  }
  return best ? modalityButtonLabel(best) : "–";
}

export async function loadSubRankingPanel(input: {
  tag: string;
  kind: SubRankingKind;
  category: string;
  sex: string;
  viewerId: string | null;
  member: boolean;
}): Promise<SubRankingPanel> {
  const tag = normalizeHashtag(input.tag);
  const waves = (await loadVisibleWaves()).filter((wave) => wave.category === input.category && wave.sex === input.sex);
  let rows: SubRankingPanelRow[];
  if (input.kind === "SPOT") {
    rows = rankAthletes(
      waves.filter((wave) => wave.spotTag === tag),
      input.viewerId,
    );
  } else {
    rows = await crewRows(tag, input.category, input.sex, input.viewerId);
    for (const row of rows) {
      row.bestModality = await bestModalityForCrew(row.athleteId, input.category, input.sex);
    }
  }
  const viewerRow = input.viewerId ? (rows.find((row) => row.athleteId === input.viewerId) ?? null) : null;
  const placeName = famousSpotPlaceName(tag) || tag;
  return {
    tag,
    kind: input.kind,
    placeName,
    explainer: input.kind === "SPOT" ? spotExplainer(placeName) : CREW_EXPLAINER,
    surfers: rows.length,
    viewerPlace: viewerRow?.place ?? null,
    viewerMovement: null,
    rows,
    viewerRow,
    member: input.member,
  };
}

function countWeekWaves(waves: WaveRow[], week: { isoYear: number; isoWeek: number }, tag: string, kind: SubRankingKind, members: Map<string, Set<string>>): number {
  return waves.filter((wave) => {
    if (wave.isoYear !== week.isoYear || wave.isoWeek !== week.isoWeek) return false;
    if (kind === "SPOT") return wave.spotTag === tag;
    return members.get(tag)?.has(wave.athleteId) ?? false;
  }).length;
}

export async function loadSubRankingsHome(input: {
  signedIn: boolean;
  viewerId: string | null;
  viewerHashtags: string[];
  viewerDivision: string;
  category: string;
  sex: string;
}): Promise<SubRankingsHomeData> {
  const stored = await prisma.subRanking.findMany();
  const byTag = new Map(stored.map((row) => [row.tag, row]));
  for (const spot of FAMOUS_SPOTS) {
    if (!byTag.has(spot.tag)) {
      byTag.set(spot.tag, {
        tag: spot.tag,
        kind: "SPOT",
        placeName: spot.placeName,
        famous: true,
        createdById: null,
        createdAt: new Date(),
      });
    }
  }

  const athletes = await prisma.athlete.findMany({
    select: {
      id: true,
      hashtags: true,
      birthDate: true,
      user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
    },
  });
  const members = new Map<string, Set<string>>();
  const publicIds = new Set<string>();
  for (const athlete of athletes) {
    const access = athleteAccess({
      birthDate: athlete.birthDate,
      accountStatus: athlete.user.accountStatus,
      signedUpMinor: athlete.user.signedUpMinor,
      publicOptIn: athlete.user.publicOptIn,
    });
    if (!access.publicProfile) continue;
    publicIds.add(athlete.id);
    for (const raw of athlete.hashtags) {
      const tag = normalizeHashtag(raw);
      if (!tag || !isPublicSubrankingTag(tag)) continue;
      const set = members.get(tag) ?? new Set<string>();
      set.add(athlete.id);
      members.set(tag, set);
      if (!byTag.has(tag)) {
        byTag.set(tag, {
          tag,
          kind: "CREW",
          placeName: "",
          famous: false,
          createdById: null,
          createdAt: new Date(),
        });
      }
    }
  }

  const waves = await loadVisibleWaves();
  const week = lastClosedWeek();
  const kinds = new Map<string, SubRankingKind>();
  for (const row of byTag.values()) kinds.set(row.tag, row.kind);

  const spotWaveCounts = [...byTag.values()]
    .filter((row) => row.kind === "SPOT" && isPublicSubrankingTag(row.tag))
    .map((row) => ({
      tag: row.tag,
      famous: row.famous,
      waves: countWeekWaves(waves, week, row.tag, "SPOT", members),
      surfers: new Set(waves.filter((wave) => wave.spotTag === row.tag).map((wave) => wave.athleteId)).size,
    }));

  const famousActive = spotWaveCounts
    .filter((row) => row.famous && row.waves >= FAMOUS_SPOT_ACTIVITY_WAVES)
    .sort((a, b) => b.waves - a.waves || a.tag.localeCompare(b.tag));
  const otherSpots = spotWaveCounts
    .filter((row) => row.waves > 0 && !famousActive.some((item) => item.tag === row.tag))
    .sort((a, b) => b.waves - a.waves || a.tag.localeCompare(b.tag));
  const featuredSpots = [...famousActive, ...otherSpots].slice(0, FEATURED_SPOT_SLOTS).map((row) => ({
    tag: row.tag,
    kind: "SPOT" as const,
    surfers: row.surfers,
    place: null,
    movement: null,
  }));

  const crewWaveCounts = [...byTag.values()]
    .filter((row) => row.kind === "CREW" && isPublicSubrankingTag(row.tag))
    .map((row) => ({
      tag: row.tag,
      waves: countWeekWaves(waves, week, row.tag, "CREW", members),
      surfers: members.get(row.tag)?.size ?? 0,
    }))
    .filter((row) => row.waves > 0)
    .sort((a, b) => b.waves - a.waves || a.tag.localeCompare(b.tag));
  const featuredCrews = crewWaveCounts.slice(0, FEATURED_CREW_SLOTS).map((row) => ({
    tag: row.tag,
    kind: "CREW" as const,
    surfers: row.surfers,
    place: null,
    movement: null,
  }));

  const yoursTags = input.viewerHashtags.map((tag) => normalizeHashtag(tag)).filter((tag) => isPublicSubrankingTag(tag));
  const yoursSpots: SubRankingListItem[] = [];
  const yoursCrews: SubRankingListItem[] = [];
  const panels: Record<string, SubRankingPanel> = {};

  async function panelFor(tag: string, kind: SubRankingKind, member: boolean) {
    if (panels[tag]) return panels[tag]!;
    const panel = await loadSubRankingPanel({
      tag,
      kind,
      category: input.category,
      sex: input.sex,
      viewerId: input.viewerId,
      member,
    });
    panels[tag] = panel;
    return panel;
  }

  for (const tag of yoursTags) {
    const kind = kinds.get(tag) ?? "CREW";
    const panel = await panelFor(tag, kind, true);
    const item: SubRankingListItem = {
      tag,
      kind,
      surfers: panel.surfers,
      place: panel.viewerPlace,
      movement: panel.viewerMovement,
    };
    if (kind === "SPOT") yoursSpots.push(item);
    else yoursCrews.push(item);
  }
  yoursSpots.sort((a, b) => (a.place ?? 9999) - (b.place ?? 9999));
  yoursCrews.sort((a, b) => (a.place ?? 9999) - (b.place ?? 9999));

  const featuredTags = [...featuredSpots, ...featuredCrews];
  for (const item of featuredTags) {
    await panelFor(item.tag, item.kind, yoursTags.includes(item.tag));
  }

  const hasMembership = yoursSpots.length + yoursCrews.length > 0;
  const defaultTag = input.signedIn
    ? (yoursSpots[0]?.tag ?? yoursCrews[0]?.tag ?? featuredSpots[0]?.tag ?? featuredCrews[0]?.tag ?? null)
    : (featuredSpots[0]?.tag ?? featuredCrews[0]?.tag ?? null);

  if (defaultTag && !panels[defaultTag]) {
    const kind = kinds.get(defaultTag) ?? "SPOT";
    await panelFor(defaultTag, kind, yoursTags.includes(defaultTag));
  }

  void seasonWeekNumber;
  const searchItems: SubRankingListItem[] = [...byTag.values()]
    .filter((row) => isPublicSubrankingTag(row.tag))
    .map((row) => ({
      tag: row.tag,
      kind: row.kind,
      surfers: row.kind === "SPOT"
        ? new Set(waves.filter((wave) => wave.spotTag === row.tag).map((wave) => wave.athleteId)).size
        : (members.get(row.tag)?.size ?? 0),
      place: null,
      movement: null,
    }))
    .sort((a, b) => a.tag.localeCompare(b.tag));
  return {
    featuredSpots,
    featuredCrews,
    yoursSpots,
    yoursCrews,
    signedIn: input.signedIn,
    hasMembership,
    panels,
    defaultTag,
    viewerDivision: input.viewerDivision,
    searchItems,
  };
}

export async function ensureFamousSpots(): Promise<void> {
  for (const spot of FAMOUS_SPOTS) {
    await prisma.subRanking.upsert({
      where: { tag: spot.tag },
      create: { tag: spot.tag, kind: "SPOT", placeName: spot.placeName, famous: true },
      update: { kind: "SPOT", placeName: spot.placeName, famous: true },
    });
  }
}

export async function listSpotChoices(): Promise<{ tag: string; placeName: string }[]> {
  await ensureFamousSpots().catch(() => undefined);
  const rows = await prisma.subRanking.findMany({ where: { kind: "SPOT" }, orderBy: { tag: "asc" } });
  return rows.map((row) => ({ tag: row.tag, placeName: row.placeName || row.tag }));
}
