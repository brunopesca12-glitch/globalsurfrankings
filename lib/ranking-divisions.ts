import { CATEGORY_CODES, divisionLabel } from "@/lib/category";
import { THEMES } from "@/lib/catalogue";

/**
 * Division filter of the Rankings section (item 8, PACOTE_DEV_PENDENTE.md line 452):
 * "Filtro por divisão (Open men, Open women, Masters 40+ men, Masters 40+ women), padrão Open men.
 * O filtro passa a listar também 50+, 60+, sub-18 e sub-15, masculino e feminino (itens 9, 9b e 9c)."
 */
export type RankingDivision = { id: string; category: string; sex: "M" | "W"; label: string };

export const DEFAULT_RANKING_DIVISION = "OPEN_M";

export function rankingDivisions(locale: "en" | "pt" = "en"): RankingDivision[] {
  return CATEGORY_CODES.flatMap((category) =>
    (["M", "W"] as const).map((sex) => ({
      id: category + "_" + sex,
      category,
      sex,
      label: divisionLabel(category, sex, locale),
    })),
  );
}

export function readRankingDivision(raw: string | undefined, locale: "en" | "pt" = "en"): RankingDivision {
  const list = rankingDivisions(locale);
  return list.find((item) => item.id === raw) ?? list.find((item) => item.id === DEFAULT_RANKING_DIVISION)!;
}

/**
 * Modality buttons use column 1, the raw modality (item 11, PACOTE_DEV_PENDENTE.md line 471):
 * "Botões da plataforma usam a coluna 1, modalidade crua: Tube, Aerial, Paddle-In, Small-Wave, Frontside, Backside, Pool."
 */
export const MODALITY_BUTTON: Record<string, string> = {
  "best-tube": "Tube",
  "best-aerial": "Aerial",
  "biggest-paddle-in": "Paddle-In",
  "best-small-wave": "Small-Wave",
  frontside: "Frontside",
  backside: "Backside",
  "wave-pool": "Pool",
};

export function modalityButtonName(slug: string, fallback: string): string {
  return MODALITY_BUTTON[slug] ?? fallback;
}

/** Every Season One modality, in catalogue order, for the Rankings section (shown even when empty). */
export function rankingModalities(): { slug: string; name: string }[] {
  return THEMES.map((theme) => ({ slug: theme.slug, name: modalityButtonName(theme.slug, theme.name) }));
}

/** Anchor of the Home Rankings section. The top menu Rankings item leads here (item 8). */
export const HOME_RANKINGS_ANCHOR = "rankings";
export const HOME_RANKINGS_HREF = "/#" + HOME_RANKINGS_ANCHOR;
