import { SEASON_SLUGS } from "@/lib/catalogue";
import { demoClipFor, isUnplayableHost } from "@/lib/demo-clips";
import { prisma } from "@/lib/db";
import { loadHeldSubmissionIds } from "@/lib/entry-hold";
import { isEnvelopedPath, publicPlayback } from "@/lib/envelope";
import { judgingHasClosed } from "@/lib/iso-week";
import { athleteAccess } from "@/lib/minor-privacy";
import { modalityButtonLabel, seasonWeekNumber } from "@/lib/nomenclature";
import { pointsForWave } from "@/lib/weekly-standings";
import { PRESEASON, SEASON_ONE, SEASON_ONE_OPENS_AT } from "@/lib/seasons";
import { showPreseasonRanking } from "@/lib/staging-ranking-view";
import { appNow } from "@/lib/qa-clock";
import type { Locale } from "@/lib/locale-path";
import { keepPtPath } from "@/lib/locale-path";

/** Proposal D column titles. Pool is named Pool Ride on the weekly strip. */
export const THIS_WEEK_MODALITIES: readonly { slug: string; label: string; labelPt: string }[] = [
  { slug: "best-tube", label: "Tube", labelPt: "Tube" },
  { slug: "best-aerial", label: "Aerial", labelPt: "Aerial" },
  { slug: "biggest-paddle-in", label: "Paddle-In", labelPt: "Paddle-In" },
  { slug: "best-small-wave", label: "Small Wave", labelPt: "Small Wave" },
  { slug: "frontside", label: "Frontside", labelPt: "Frontside" },
  { slug: "backside", label: "Backside", labelPt: "Backside" },
  { slug: "wave-pool", label: "Pool Ride", labelPt: "Pool Ride" },
];

export type PublishedWave = {
  entryId: string;
  athleteId: string;
  slug: string;
  displayName: string;
  publicProfile: boolean;
  publicVideo: boolean;
  modality: string;
  category: string;
  sex: string;
  isoYear: number;
  isoWeek: number;
  week: number;
  weeklyPlace: number;
  fieldSize: number;
  points: number;
  videoUrl: string;
  enveloped: boolean;
};

export type RankingBestWave = {
  entryId: string;
  week: number;
  weeklyPlace: number;
  fieldSize: number;
  points: number;
  modality: string;
};

export type AthleteRankedWave = PublishedWave & {
  playbackSrc: string | null;
  posterFrame: string | null;
  showVideo: boolean;
};

export type ThisWeekRow = {
  entryId: string;
  athleteId: string;
  slug: string;
  displayName: string;
  publicProfile: boolean;
  publicVideo: boolean;
  weeklyPlace: number;
  fieldSize: number;
  points: number;
  playbackSrc: string | null;
  posterFrame: string | null;
  thumbSrc: string | null;
};

export type ThisWeekColumn = {
  slug: string;
  label: string;
  rows: ThisWeekRow[];
};

export type ThisWeekBoard = {
  weeks: number[];
  week: number | null;
  division: string;
  columns: ThisWeekColumn[];
  empty: boolean;
};

export function fieldPlaceLabel(place: number, field: number, locale: Locale = "en"): string {
  return locale === "pt" ? `#${place} de ${field}` : `#${place} of ${field}`;
}

export function weekLabel(week: number, locale: Locale = "en"): string {
  return locale === "pt" ? `Semana ${week}` : `Week ${week}`;
}

export function thisWeekModalityLabel(slug: string, locale: Locale = "en"): string {
  const row = THIS_WEEK_MODALITIES.find((item) => item.slug === slug);
  if (!row) return modalityButtonLabel(slug);
  return locale === "pt" ? row.labelPt : row.label;
}

export function isPublishedRankedWave(
  entry: {
    status: string;
    voidedAt?: Date | null;
    holdReason?: string | null;
    weeklyPlace?: number | null;
    isoYear: number;
    isoWeek: number;
    placement: { place: number } | null;
  },
  now: Date,
): boolean {
  if (entry.voidedAt) return false;
  if (entry.status !== "PLACED") return false;
  if (!entry.placement) return false;
  if (entry.holdReason === "QUORUM") return false;
  if (!judgingHasClosed(entry.isoYear, entry.isoWeek, now)) return false;
  const place = entry.weeklyPlace ?? entry.placement.place;
  return Number.isInteger(place) && place > 0;
}

export function athleteMayWatchWave(input: { publicVideo: boolean; owner: boolean }): boolean {
  return input.publicVideo || input.owner;
}

export function wavePagePath(entryId: string): string {
  return `/waves/${encodeURIComponent(entryId)}`;
}

/** Same stand-in as WavePlayer: seed hosts that cannot play become a local demo clip. */
export function playableMediaSrc(url: string): string {
  if (!url) return url;
  const [base, hash] = url.split("#");
  const playable = isUnplayableHost(base ?? url) ? `/demo-waves/${demoClipFor(base ?? url)}` : (base ?? url);
  return hash ? `${playable}#${hash}` : playable;
}

export function athleteProfilePath(slug: string, locale: Locale): string {
  return keepPtPath(`/athlete/${encodeURIComponent(slug)}`, locale);
}

function seasonScope() {
  const preseason = showPreseasonRanking();
  return {
    preseason,
    startsOn: preseason ? PRESEASON.startsOn : SEASON_ONE.startsOn,
    where: preseason
      ? { season: { vintage: PRESEASON.vintage } }
      : { season: { vintage: SEASON_ONE.vintage, countsForRanking: true }, createdAt: { gte: SEASON_ONE_OPENS_AT } },
  };
}

function contestKey(modality: string, category: string, sex: string): string {
  return `${modality}:${category}:${sex}`;
}

function weekFieldKey(modality: string, category: string, sex: string, isoYear: number, isoWeek: number): string {
  return `${contestKey(modality, category, sex)}:${isoYear}:${isoWeek}`;
}

type LoadedEntry = {
  id: string;
  athleteId: string;
  isoYear: number;
  isoWeek: number;
  weeklyPlace: number | null;
  category: string;
  sex: string;
  status: string;
  holdReason: string | null;
  voidedAt: Date | null;
  videoUrl: string;
  createdAt: Date;
  themeId: string;
  theme: { slug: string };
  placement: { place: number } | null;
  media: { envelopedPath: string | null } | null;
  athlete: {
    displayName: string;
    slug: string;
    birthDate: Date;
    userId: string;
    user: { accountStatus: "ACTIVE" | "PENDING_GUARDIAN"; signedUpMinor: boolean; publicOptIn: boolean };
  };
};

async function loadVisibleEntries(extra?: { athleteId?: string }): Promise<LoadedEntry[]> {
  const scope = seasonScope();
  const entries = await prisma.entry.findMany({
    where: {
      ...scope.where,
      status: { in: ["SUBMITTED", "PLACED"] },
      voidedAt: null,
      theme: { slug: { in: [...SEASON_SLUGS] } },
      athlete: { user: { accountStatus: "ACTIVE" } },
      ...(extra?.athleteId ? { athleteId: extra.athleteId } : {}),
    },
    select: {
      id: true,
      athleteId: true,
      isoYear: true,
      isoWeek: true,
      weeklyPlace: true,
      category: true,
      sex: true,
      status: true,
      holdReason: true,
      voidedAt: true,
      videoUrl: true,
      createdAt: true,
      themeId: true,
      theme: { select: { slug: true } },
      placement: { select: { place: true } },
      media: { select: { envelopedPath: true } },
      athlete: {
        select: {
          displayName: true,
          slug: true,
          birthDate: true,
          userId: true,
          user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
        },
      },
    },
  });
  const held = await loadHeldSubmissionIds(
    prisma,
    entries.map((entry) => entry.athlete.userId),
  );
  return entries.filter((entry) => !held.has(entry.id));
}

function toPublishedWaves(entries: LoadedEntry[], now: Date, startsOn: string): PublishedWave[] {
  const published = entries.filter((entry) => isPublishedRankedWave(entry, now));
  const weeklyField = new Map<string, number>();
  const boardField = new Map<string, number>();
  for (const entry of published) {
    const board = `${entry.themeId}:${entry.category}:${entry.sex}`;
    boardField.set(board, (boardField.get(board) ?? 0) + 1);
    const week = weekFieldKey(entry.theme.slug, entry.category, entry.sex, entry.isoYear, entry.isoWeek);
    weeklyField.set(week, (weeklyField.get(week) ?? 0) + 1);
  }
  return published.map((entry) => {
    const access = athleteAccess({
      birthDate: entry.athlete.birthDate,
      accountStatus: entry.athlete.user.accountStatus,
      signedUpMinor: entry.athlete.user.signedUpMinor,
      publicOptIn: entry.athlete.user.publicOptIn,
    });
    const weeklyPlace = entry.weeklyPlace ?? entry.placement!.place;
    const fieldSize = weeklyField.get(weekFieldKey(entry.theme.slug, entry.category, entry.sex, entry.isoYear, entry.isoWeek)) ?? 0;
    const boardEntrants = boardField.get(`${entry.themeId}:${entry.category}:${entry.sex}`) ?? 0;
    return {
      entryId: entry.id,
      athleteId: entry.athleteId,
      slug: entry.athlete.slug,
      displayName: entry.athlete.displayName,
      publicProfile: access.publicProfile,
      publicVideo: access.publicVideo,
      modality: entry.theme.slug,
      category: entry.category,
      sex: entry.sex,
      isoYear: entry.isoYear,
      isoWeek: entry.isoWeek,
      week: seasonWeekNumber(entry.isoYear, entry.isoWeek, startsOn),
      weeklyPlace,
      fieldSize: Math.max(fieldSize, weeklyPlace),
      points: pointsForWave({
        weeklyPlace: entry.weeklyPlace,
        boardPlace: entry.placement!.place,
        weeklyEntrants: fieldSize,
        boardEntrants,
      }),
      videoUrl: entry.videoUrl,
      enveloped: isEnvelopedPath(entry.media?.envelopedPath),
    };
  });
}

export async function loadPublishedWaves(now = appNow()): Promise<PublishedWave[]> {
  try {
    const scope = seasonScope();
    const entries = await loadVisibleEntries();
    return toPublishedWaves(entries, now, scope.startsOn);
  } catch {
    return [];
  }
}

export function pickBestWave(waves: readonly PublishedWave[]): PublishedWave | null {
  if (waves.length === 0) return null;
  return [...waves].sort((left, right) => {
    if (left.weeklyPlace !== right.weeklyPlace) return left.weeklyPlace - right.weeklyPlace;
    if (left.points !== right.points) return right.points - left.points;
    return right.week - left.week;
  })[0]!;
}

export function bestWaveForAthlete(
  waves: readonly PublishedWave[],
  athleteId: string,
  input: { modality?: string; category: string; sex: string },
): RankingBestWave | null {
  const mine = waves.filter(
    (wave) =>
      wave.athleteId === athleteId &&
      wave.category === input.category &&
      wave.sex === input.sex &&
      (!input.modality || wave.modality === input.modality) &&
      wave.publicVideo,
  );
  const best = pickBestWave(mine);
  if (!best) return null;
  return {
    entryId: best.entryId,
    week: best.week,
    weeklyPlace: best.weeklyPlace,
    fieldSize: best.fieldSize,
    points: best.points,
    modality: best.modality,
  };
}

export async function loadAthleteRankedWaves(
  athleteId: string,
  input: { owner: boolean; now?: Date },
): Promise<AthleteRankedWave[]> {
  try {
    const now = input.now ?? appNow();
    const scope = seasonScope();
    const contestEntries = await loadVisibleEntries();
    const published = toPublishedWaves(contestEntries, now, scope.startsOn).filter((wave) => wave.athleteId === athleteId);
    return published
      .sort((left, right) => right.week - left.week || left.modality.localeCompare(right.modality) || left.weeklyPlace - right.weeklyPlace)
      .map((wave) => {
        const showVideo = athleteMayWatchWave({ publicVideo: wave.publicVideo, owner: input.owner });
        const original = playableMediaSrc(wave.videoUrl || `/media/entries/${wave.entryId}`);
        const playback = publicPlayback(wave.entryId, wave.enveloped, original);
        return {
          ...wave,
          showVideo,
          playbackSrc: showVideo ? playback.src : null,
          posterFrame: showVideo ? playback.posterFrame : null,
        };
      });
  } catch {
    return [];
  }
}

function playbackForWave(wave: PublishedWave, allowVideo: boolean) {
  if (!allowVideo) return { playbackSrc: null, posterFrame: null, thumbSrc: null };
  const original = playableMediaSrc(wave.videoUrl || `/media/entries/${wave.entryId}`);
  const playback = publicPlayback(wave.entryId, wave.enveloped, original);
  return {
    playbackSrc: playback.src,
    posterFrame: playback.posterFrame,
    thumbSrc: `${original.split("#")[0]}#t=0.5`,
  };
}

export function buildThisWeekBoard(
  waves: readonly PublishedWave[],
  input: { divisionCategory: string; divisionSex: string; week?: number | null; locale?: Locale },
): ThisWeekBoard {
  const locale = input.locale ?? "en";
  const scoped = waves.filter((wave) => wave.category === input.divisionCategory && wave.sex === input.divisionSex);
  const weeks = [...new Set(scoped.map((wave) => wave.week))].sort((a, b) => a - b);
  const week = input.week && weeks.includes(input.week) ? input.week : (weeks[weeks.length - 1] ?? null);
  const columns = THIS_WEEK_MODALITIES.map((modality) => {
    const rows = scoped
      .filter((wave) => wave.week === week && wave.modality === modality.slug)
      .sort((left, right) => left.weeklyPlace - right.weeklyPlace || left.displayName.localeCompare(right.displayName))
      .map((wave) => {
        const media = playbackForWave(wave, wave.publicVideo);
        return {
          entryId: wave.entryId,
          athleteId: wave.athleteId,
          slug: wave.slug,
          displayName: wave.displayName,
          publicProfile: wave.publicProfile,
          publicVideo: wave.publicVideo,
          weeklyPlace: wave.weeklyPlace,
          fieldSize: wave.fieldSize,
          points: wave.points,
          ...media,
        };
      });
    return { slug: modality.slug, label: thisWeekModalityLabel(modality.slug, locale), rows };
  });
  return {
    weeks,
    week,
    division: `${input.divisionCategory}_${input.divisionSex}`,
    columns,
    empty: week == null,
  };
}

export async function loadThisWeekBoard(input: {
  divisionCategory: string;
  divisionSex: string;
  week?: number | null;
  locale?: Locale;
  now?: Date;
}): Promise<ThisWeekBoard> {
  const waves = await loadPublishedWaves(input.now);
  return buildThisWeekBoard(waves, input);
}

export function emptyThisWeekBoard(division: string, locale: Locale = "en"): ThisWeekBoard {
  return {
    weeks: [],
    week: null,
    division,
    columns: THIS_WEEK_MODALITIES.map((modality) => ({
      slug: modality.slug,
      label: thisWeekModalityLabel(modality.slug, locale),
      rows: [],
    })),
    empty: true,
  };
}
