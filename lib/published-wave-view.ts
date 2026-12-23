import { THEMES } from "@/lib/catalogue";
import { modalityButtonLabel } from "@/lib/nomenclature";
import { keepPtPath, type Locale } from "@/lib/locale-path";

/** Client-safe labels and types. This file must not import the database. */
export const THIS_WEEK_MODALITIES: readonly { slug: string; label: string; labelPt: string }[] = THEMES.map((theme) => ({
  slug: theme.slug,
  label: theme.name,
  labelPt: theme.namePt,
}));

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
  createdAt: Date;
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

export function wavePagePath(entryId: string): string {
  return `/waves/${encodeURIComponent(entryId)}`;
}

export function athleteProfilePath(slug: string, locale: Locale): string {
  return keepPtPath(`/athlete/${encodeURIComponent(slug)}`, locale);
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
