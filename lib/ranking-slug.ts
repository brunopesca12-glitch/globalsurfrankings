import { NOMENCLATURE } from "@/lib/nomenclature";
import { normalizeHashtag } from "@/lib/leaderboard";
import { keepPtPath, type Locale } from "@/lib/locale-path";
import { COUNTRY_CODES } from "@/lib/countries";
import { DEFAULT_RANKING_DIVISION } from "@/lib/ranking-divisions";
import { isReservedSubrankingTag } from "@/lib/reserved-subranking-tags";

/** Canonical slug of The Crown on `/rankings/[slug]`. */
export const CROWN_RANKING_SLUG = "the-crown";

const CROWN_ALIASES = new Set(["the-crown", "crown", "world"]);

/** Canonical public ranking slug for each modality. */
export const TITLE_CANONICAL: Record<string, string> = {
  "best-tube": "tube",
  "best-aerial": "aerial",
  "biggest-paddle-in": "paddle-in",
  "best-small-wave": "small-wave",
  frontside: "frontside",
  backside: "backside",
  "wave-pool": "pool",
};

/** Old ranking slugs and short names that resolve to a modality. */
const TITLE_ALIASES: Record<string, string> = {
  tube: "best-tube",
  aerial: "best-aerial",
  "paddle-in": "biggest-paddle-in",
  "small-wave": "best-small-wave",
  pool: "wave-pool",
  "best-tube": "best-tube",
  "best-aerial": "best-aerial",
  "biggest-paddle-in": "biggest-paddle-in",
  "best-small-wave": "best-small-wave",
  "wave-pool": "wave-pool",
  frontside: "frontside",
  backside: "backside",
  "title-best-tube": "best-tube",
  "title-best-aerial": "best-aerial",
  "title-biggest-paddle-in": "biggest-paddle-in",
  "title-best-small-wave": "best-small-wave",
  "title-frontside": "frontside",
  "title-backside": "backside",
  "title-wave-pool": "wave-pool",
  "title-pool-ride": "wave-pool",
  "title-pool": "wave-pool",
  "title-tube": "best-tube",
  "title-aerial": "best-aerial",
};

const TITLE_SLUGS = new Set(NOMENCLATURE.map((row) => row.slug));
const CANONICAL_TITLE_SLUGS = new Set(Object.values(TITLE_CANONICAL));

export type RankingFamily = "crown" | "title" | "sub";

export type ResolvedRankingSlug =
  | { kind: "crown"; slug: typeof CROWN_RANKING_SLUG }
  | { kind: "title"; slug: string; modality: string }
  | { kind: "sub"; slug: string; tag: string };

export function rankingCopy(locale: Locale) {
  const pt = locale === "pt";
  return {
    viewFull: pt ? "Ver ranking completo" : "View full ranking",
    viewFullCount: (count: number) => (pt ? `Ver ranking completo (${count})` : `View full ranking (${count})`),
    showMore: pt ? "Mostrar mais 50" : "Show 50 more",
    myPosition: pt ? "Minha posição" : "My position",
    search: pt ? "Buscar atleta ou @handle" : "Search athlete or @handle",
    searchLabel: pt ? "Busca rápida" : "Quick search",
    country: pt ? "País" : "Country",
    world: pt ? "Mundo" : "World",
    division: pt ? "Divisão" : "Division",
    place: pt ? "Pos." : "Place",
    athlete: pt ? "Atleta" : "Athlete",
    total: pt ? "Total" : "Total",
    empty: pt ? "Ninguém pontuou ainda." : "No points yet.",
    noMatch: pt ? "Nenhum atleta encontrado." : "No matching athletes.",
    backHome: pt ? "Voltar ao leaderboard" : "Back to the leaderboard",
    watchWave: pt ? "Ver onda" : "Watch wave",
  };
}

export function readRankingCountry(raw: string | undefined): string {
  const code = (raw ?? "").trim().toUpperCase();
  return (COUNTRY_CODES as readonly string[]).includes(code) ? code : "";
}

export function rankingQuery(input: { division?: string; country?: string }): string {
  const params = new URLSearchParams();
  if (input.division && input.division !== DEFAULT_RANKING_DIVISION) params.set("division", input.division);
  if (input.country) params.set("country", input.country);
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function rankingPagePath(slug: string, locale: Locale, query?: { division?: string; country?: string }): string {
  return `${keepPtPath(`/rankings/${encodeURIComponent(slug)}`, locale)}${rankingQuery(query ?? {})}`;
}

export function titleRankingSlug(modality: string): string {
  return TITLE_CANONICAL[modality] ?? modality;
}

export function canonicalRankingRedirect(raw: string): string | null {
  const slug = decodeURIComponent(raw).trim().toLowerCase();
  if (!slug) return null;
  if (slug === "crown" || slug === "world") return CROWN_RANKING_SLUG;
  const modality = TITLE_ALIASES[slug];
  if (!modality) return null;
  const canonical = titleRankingSlug(modality);
  return canonical === slug ? null : canonical;
}

export function subrankingSlug(tag: string): string {
  return `sub-${normalizeHashtag(tag)}`;
}

function reservedRankingSlug(slug: string): boolean {
  return CROWN_ALIASES.has(slug) || TITLE_SLUGS.has(slug) || CANONICAL_TITLE_SLUGS.has(slug) || slug in TITLE_ALIASES;
}

/**
 * Resolve `/rankings/[slug]` to The Crown, an Every Title modality, or an active sub-ranking.
 * `sub-[tag]` always means a sub-ranking. A bare tag is a sub-ranking only when it does not
 * collide with The Crown or an Every Title slug. Unknown slugs return null (404).
 */
export function resolveRankingSlug(raw: string, activeTags: readonly string[] = []): ResolvedRankingSlug | null {
  const slug = decodeURIComponent(raw).trim().toLowerCase();
  if (!slug) return null;
  if (CROWN_ALIASES.has(slug)) return { kind: "crown", slug: CROWN_RANKING_SLUG };
  const aliased = TITLE_ALIASES[slug];
  if (aliased) return { kind: "title", slug: titleRankingSlug(aliased), modality: aliased };
  if (TITLE_SLUGS.has(slug)) return { kind: "title", slug: titleRankingSlug(slug), modality: slug };

  const tags = new Set(activeTags.map((tag) => normalizeHashtag(tag)).filter(Boolean));
  if (slug.startsWith("sub-")) {
    const tag = normalizeHashtag(slug.slice(4));
    if (!tag || isReservedSubrankingTag(tag) || !tags.has(tag)) return null;
    return { kind: "sub", slug: subrankingSlug(tag), tag };
  }
  const tag = normalizeHashtag(slug);
  if (tag && tags.has(tag) && !reservedRankingSlug(tag) && !isReservedSubrankingTag(tag)) {
    return { kind: "sub", slug: tag, tag };
  }
  return null;
}

export function countriesInRows(rows: readonly { country?: string | null }[]): string[] {
  const codes = new Set<string>();
  for (const row of rows) {
    const code = (row.country ?? "").trim().toUpperCase();
    if (code) codes.add(code);
  }
  return [...codes].sort();
}
