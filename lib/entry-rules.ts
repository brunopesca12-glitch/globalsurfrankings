import { OCEAN_ENTRY_TOLL_CENTS, WAVES_PER_MODALITY_PER_ISO_WEEK } from "@/lib/constitution";
import { poolFeeCents } from "@/lib/pool-fee";
import type { CategoryCode } from "@/lib/category";
import { themeAllowsCategory, type ThemeDefinition } from "@/lib/catalogue";
import { weekKey } from "@/lib/iso-week";

export type Environment = "OCEAN" | "POOL";

export type EntryDecision =
  | { ok: true; tollCents: number }
  | { ok: false; code: "DUTY" | "THEME_CLOSED" | "CATEGORY" | "ENVIRONMENT" | "VIDEO" }
  | { ok: false; code: "QUOTA"; modalityName: string };

export function themeIsOpen(finaleOn: string, today: string): boolean {
  return finaleOn >= today;
}

export function parseVideoUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 500) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export type WeekEntry = { themeSlug: string; isoYear: number; isoWeek: number };

/** True when this athlete already has a wave in this modality for this UTC ISO week. */
export function modalityWeekTaken(
  existing: readonly WeekEntry[],
  themeSlug: string,
  isoYear: number,
  isoWeek: number,
): boolean {
  const key = weekKey(isoYear, isoWeek);
  const taken = existing.filter(
    (entry) => entry.themeSlug === themeSlug && weekKey(entry.isoYear, entry.isoWeek) === key,
  ).length;
  return taken >= WAVES_PER_MODALITY_PER_ISO_WEEK;
}

export function quotaMessage(modalityName: string, locale: "en" | "pt" = "en"): string {
  if (locale === "pt") return `Você já inscreveu uma onda em ${modalityName} nesta semana.`;
  return `You already entered a wave in ${modalityName} this week.`;
}

export function decideEntry(input: {
  dutyCurrent: boolean;
  environment: Environment;
  theme: Pick<ThemeDefinition, "slug" | "name" | "categories" | "finaleOn" | "oceanOnly" | "poolOnly">;
  category: CategoryCode;
  existingWeeks: readonly WeekEntry[];
  isoYear: number;
  isoWeek: number;
  today: string;
  videoUrl: string;
  /** Overrides the env pool fee. Tests pass this. Production reads GSR_POOL_FEE_CENTS. */
  poolTollCents?: number;
}): EntryDecision {
  if (!input.dutyCurrent) return { ok: false, code: "DUTY" };
  if (!themeAllowsCategory(input.theme, input.category)) {
    return { ok: false, code: "CATEGORY" };
  }
  if (!themeIsOpen(input.theme.finaleOn, input.today)) return { ok: false, code: "THEME_CLOSED" };
  if (input.theme.poolOnly && input.environment !== "POOL") return { ok: false, code: "ENVIRONMENT" };
  if (input.theme.oceanOnly && input.environment !== "OCEAN") return { ok: false, code: "ENVIRONMENT" };
  if (parseVideoUrl(input.videoUrl) == null) return { ok: false, code: "VIDEO" };
  if (modalityWeekTaken(input.existingWeeks, input.theme.slug, input.isoYear, input.isoWeek)) {
    return { ok: false, code: "QUOTA", modalityName: input.theme.name };
  }
  const poolToll = input.poolTollCents ?? poolFeeCents();
  return {
    ok: true,
    tollCents: input.environment === "POOL" ? poolToll : OCEAN_ENTRY_TOLL_CENTS,
  };
}

export const ENTRY_REJECTION: Record<Exclude<EntryDecision, { ok: true }>["code"], string> = {
  DUTY: "Judging duty is not current. A wave joins Monday's verdict only when the queue is up to date.",
  QUOTA: "One wave per week in each modality.",
  THEME_CLOSED: "This event has closed. The finale has passed.",
  CATEGORY: "This event does not constitute your category's ranking.",
  ENVIRONMENT: "This wave's environment does not belong in this event.",
  VIDEO: "That link needs to start with http:// or https://.",
};

const ENTRY_REJECTION_PT: typeof ENTRY_REJECTION = {
  DUTY: "O dever de julgamento não está em dia. Uma onda entra no veredito de segunda só quando a fila está em dia.",
  QUOTA: "Uma onda por semana em cada modalidade.",
  THEME_CLOSED: "Este evento fechou. A final já passou.",
  CATEGORY: "Este evento não entra no ranking da sua divisão.",
  ENVIRONMENT: "O ambiente desta onda não pertence a este evento.",
  VIDEO: "Esse link precisa começar com http:// ou https://.",
};

export function entryRejection(code: keyof typeof ENTRY_REJECTION, locale: "en" | "pt" = "en"): string {
  return locale === "pt" ? ENTRY_REJECTION_PT[code] : ENTRY_REJECTION[code];
}
