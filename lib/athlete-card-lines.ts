import { ordinal } from "@/lib/format";
import { modalityButtonLabel, nomenclatureFor, OVERALL_YEAR_TITLE, weekTitle } from "@/lib/nomenclature";

export type CardLocale = "en" | "pt";

export type AthleteCardRow = {
  number: string;
  title: string;
  subtitle: string;
  lime: boolean;
};

export type RankingCandidate = {
  place: number;
  field: number;
  world: boolean;
  global: boolean;
  modality: string | null;
  scopeLabel: string;
};

export type TitleWin = {
  title: string;
  scopeLabel: string;
};

export type WeeklyFinish = {
  place: number;
  modality: string;
  week: number;
};

export type CardLineInput = {
  locale: CardLocale;
  week: number;
  rookie: boolean;
  judgingWave: boolean;
  titles: TitleWin[];
  rankings: RankingCandidate[];
  globalWorld: { place: number; field: number } | null;
  weekly: WeeklyFinish | null;
  streak: { weeks: number; since: number } | null;
  seasonPoints: number;
};

const MAX_ROWS = 5;

export function cardName(displayName: string | null | undefined, handle: string): string {
  const name = (displayName ?? "").trim();
  return name || handle;
}

export function identitySubtitle(input: {
  country: string | null;
  division: string | null;
}): string {
  return [input.country, input.division].filter((part) => Boolean(part && part.trim())).join(" · ");
}

export function weekLabel(week: number, locale: CardLocale): string {
  return locale === "pt" ? `TEMPORADA 1 · S${week}` : `SEASON ONE · W${week}`;
}

export function footerRight(locale: CardLocale): string {
  return locale === "pt" ? "Resultados do registro público" : "Results from the public log";
}

export function placeLabel(place: number, locale: CardLocale): string {
  return locale === "pt" ? `${place}º` : ordinal(place);
}

export function topPercent(place: number, field: number): number {
  if (field <= 0 || place <= 0) return 0;
  return Math.max(1, Math.ceil((place / field) * 100));
}

export function modalityName(slug: string, locale: CardLocale): string {
  const row = nomenclatureFor(slug);
  if (!row) return modalityButtonLabel(slug, slug);
  return locale === "pt" ? ptModality(slug, row.modality) : row.modality;
}

function ptModality(slug: string, fallback: string): string {
  const names: Record<string, string> = {
    tube: "Tubo",
    "tube-of-consequence": "Tubo de Consequência",
    "step-off-tube": "Tubo de Step-Off",
    "frontside-lines": "Linhas de Frontside",
    "big-frontside-lines": "Linhas Grandes de Frontside",
    "backside-lines": "Linhas de Backside",
    "big-backside-lines": "Linhas Grandes de Backside",
    "beach-break": "Beach Break",
    "overhead-beach-break": "Beach Break Overhead",
    "small-beach-break": "Beach Break Pequeno",
    aerial: "Aéreo",
    "big-wave-paddle-in": "Onda Grande Remada",
    "big-wave-tow-in": "Onda Grande de Reboque",
    "pool-tube": "Tubo de Piscina",
    "pool-frontside-lines": "Linhas de Frontside na Piscina",
    "pool-backside-lines": "Linhas de Backside na Piscina",
    "pool-aerial": "Aéreo de Piscina",
  };
  return names[slug] ?? fallback;
}

export function globalLabel(locale: CardLocale): string {
  return locale === "pt" ? "Surfista Global do Ano" : OVERALL_YEAR_TITLE;
}

export function worldLabel(locale: CardLocale): string {
  return locale === "pt" ? "Mundo" : "World";
}

export function annualTitleName(modality: string | null, locale: CardLocale): string {
  if (!modality) {
    return locale === "pt" ? "Surfista Global do Ano" : OVERALL_YEAR_TITLE;
  }
  const row = nomenclatureFor(modality);
  if (!row) return modality;
  if (locale !== "pt") return row.year;
  const titles: Record<string, string> = {
    tube: "Tubo do Ano",
    aerial: "Aéreo do Ano",
    "big-wave-paddle-in": "Campeão de Remada do Ano",
    "small-beach-break": "Onda Pequena do Ano",
    "frontside-lines": "Frontside do Ano",
    "backside-lines": "Backside do Ano",
    "pool-tube": "Tubo de Piscina do Ano",
  };
  return titles[modality] ?? row.year;
}

/** Best place: lower number wins. Ties: World before country, Global Surfer of the Year before a modality. */
export function compareRankingCandidates(a: RankingCandidate, b: RankingCandidate): number {
  if (a.place !== b.place) return a.place - b.place;
  if (a.world !== b.world) return a.world ? -1 : 1;
  if (a.global !== b.global) return a.global ? -1 : 1;
  return 0;
}

export function bestAnnualRanking(rankings: readonly RankingCandidate[]): RankingCandidate | null {
  const eligible = rankings.filter((row) => row.place > 0 && row.field > 0);
  if (eligible.length === 0) return null;
  return [...eligible].sort(compareRankingCandidates)[0] ?? null;
}

function rankingTitle(row: RankingCandidate, locale: CardLocale): string {
  const board = row.global ? globalLabel(locale) : modalityName(row.modality ?? "", locale);
  return `${board} · ${row.scopeLabel}`;
}

function rankingSubtitle(locale: CardLocale): string {
  return locale === "pt" ? "ranking anual" : "annual ranking";
}

function forbiddenNumber(value: string): boolean {
  const trimmed = value.trim();
  return trimmed === "" || trimmed === "0" || trimmed === "–" || trimmed === "-" || trimmed === "—";
}

function pushRow(rows: AthleteCardRow[], row: AthleteCardRow): void {
  if (rows.length >= MAX_ROWS) return;
  if (forbiddenNumber(row.number)) return;
  if (!row.title.trim() || !row.subtitle.trim()) return;
  if (row.title.includes("0") && row.number === "0") return;
  rows.push(row);
}

export function rookieRow(input: { locale: CardLocale; week: number; judgingWave: boolean }): AthleteCardRow {
  const subtitle = input.judgingWave
    ? input.locale === "pt"
      ? "primeira onda no julgamento · resultado na segunda"
      : "first wave in judging · result Monday"
    : input.locale === "pt"
      ? "envie a primeira onda · resultado na segunda"
      : "enter a first wave · result Monday";
  return {
    number: `W${input.week}`,
    title: input.locale === "pt" ? "Temporada Um · Estreante" : "Season One · Rookie",
    subtitle,
    lime: true,
  };
}

/**
 * Card rows in priority 1 → 6, at most 5, never 0 or –.
 * Rookie (no published result) is a single row.
 */
export function buildAthleteCardRows(input: CardLineInput): AthleteCardRow[] {
  if (input.rookie) {
    return [rookieRow({ locale: input.locale, week: input.week, judgingWave: input.judgingWave })];
  }

  const rows: AthleteCardRow[] = [];

  for (const title of input.titles) {
    pushRow(rows, {
      number: "1",
      title: title.title,
      subtitle: title.scopeLabel,
      lime: false,
    });
  }

  const best = bestAnnualRanking(input.rankings);
  if (best) {
    pushRow(rows, {
      number: `#${best.place}`,
      title: rankingTitle(best, input.locale),
      subtitle: rankingSubtitle(input.locale),
      lime: true,
    });
  }

  const globalIsBest = Boolean(best?.global && best.world);
  if (input.globalWorld && input.globalWorld.place > 0 && input.globalWorld.field > 0 && !globalIsBest) {
    const pct = topPercent(input.globalWorld.place, input.globalWorld.field);
    if (pct > 0) {
      pushRow(rows, {
        number: `#${input.globalWorld.place}`,
        title: `${globalLabel(input.locale)} · ${worldLabel(input.locale)}`,
        subtitle: input.locale === "pt" ? `Top ${pct}%` : `Top ${pct}%`,
        lime: false,
      });
    }
  }

  if (input.weekly && input.weekly.place >= 1 && input.weekly.place <= 10) {
    pushRow(rows, {
      number: placeLabel(input.weekly.place, input.locale),
      title: input.locale === "pt" ? modalityName(input.weekly.modality, input.locale) : weekTitle(input.weekly.modality) || modalityName(input.weekly.modality, input.locale),
      subtitle: `W${input.weekly.week}`,
      lime: false,
    });
  }

  if (input.streak && input.streak.weeks >= 2) {
    pushRow(rows, {
      number: String(input.streak.weeks),
      title: input.locale === "pt" ? "Semanas seguidas" : "Weeks in a row",
      subtitle:
        input.locale === "pt"
          ? `entrou toda semana desde S${input.streak.since}`
          : `entered every week since W${input.streak.since}`,
      lime: false,
    });
  }

  if (input.seasonPoints > 0) {
    const points = formatCardPoints(input.seasonPoints);
    pushRow(rows, {
      number: points,
      title: input.locale === "pt" ? "Pontos da temporada" : "Season points",
      subtitle: input.locale === "pt" ? "dez melhores semanas de cada modalidade" : "ten best weeks of each modality",
      lime: false,
    });
  }

  return rows.slice(0, MAX_ROWS);
}

export function formatCardPoints(points: number): string {
  const rounded = Math.round(points * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/0$/, "").replace(/\.$/, "");
}

export function nameFontSize(name: string, base: number, maxWidth: number): number {
  const width = Math.max(1, name.length) * base * 0.52;
  if (width <= maxWidth) return base;
  return Math.max(Math.round(base * 0.55), Math.floor((base * maxWidth) / width));
}
