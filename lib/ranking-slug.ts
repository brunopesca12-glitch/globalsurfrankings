import { NOMENCLATURE } from "@/lib/nomenclature";
import { normalizeHashtag } from "@/lib/leaderboard";
import { keepPtPath, type Locale } from "@/lib/locale-path";
import { COUNTRY_CODES } from "@/lib/countries";
import { DEFAULT_RANKING_DIVISION } from "@/lib/ranking-divisions";
import { isPublicSubrankingTag } from "@/lib/reserved-subranking-tags";
import { isFamousSpotTag } from "@/lib/subranking-kinds";

/** Canonical slug of Global Surfer of the Year on `/rankings/[slug]`. */
export const GLOBAL_RANKING_SLUG = "global";

const GLOBAL_ALIASES = new Set(["global", "world"]);

/** Canonical public ranking slug for each modality. */
export const TITLE_CANONICAL: Record<string, string> = {
  tube: "tube",
  "tube-of-consequence": "tube-of-consequence",
  "step-off-tube": "step-off-tube",
  "frontside-lines": "frontside-lines",
  "big-frontside-lines": "big-frontside-lines",
  "backside-lines": "backside-lines",
  "big-backside-lines": "big-backside-lines",
  "beach-break": "beach-break",
  "overhead-beach-break": "overhead-beach-break",
  "small-beach-break": "small-beach-break",
  aerial: "aerial",
  "big-wave-paddle-in": "big-wave-paddle-in",
  "big-wave-tow-in": "big-wave-tow-in",
  "pool-tube": "pool-tube",
  "pool-frontside-lines": "pool-frontside-lines",
  "pool-backside-lines": "pool-backside-lines",
  "pool-aerial": "pool-aerial",
};

/** Old ranking slugs and short names that resolve to a modality. */
const TITLE_ALIASES: Record<string, string> = {
  tube: "tube",
  aerial: "aerial",
  "best-tube": "tube",
  "best-aerial": "aerial",
  "biggest-paddle-in": "big-wave-paddle-in",
  "paddle-in": "big-wave-paddle-in",
  "best-small-wave": "small-beach-break",
  "small-wave": "small-beach-break",
  "wave-pool": "pool-tube",
  pool: "pool-tube",
  frontside: "frontside-lines",
  backside: "backside-lines",
  "title-best-tube": "tube",
  "title-best-aerial": "aerial",
  "title-biggest-paddle-in": "big-wave-paddle-in",
  "title-best-small-wave": "small-beach-break",
  "title-frontside": "frontside-lines",
  "title-backside": "backside-lines",
  "title-wave-pool": "pool-tube",
  "title-pool-ride": "pool-tube",
  "title-pool": "pool-tube",
  "title-tube": "tube",
  "title-aerial": "aerial",
};

const TITLE_SLUGS = new Set(NOMENCLATURE.map((row) => row.slug));
const CANONICAL_TITLE_SLUGS = new Set(Object.values(TITLE_CANONICAL));

export type RankingFamily = "global" | "title" | "sub";

export type ResolvedRankingSlug =
  | { kind: "global"; slug: typeof GLOBAL_RANKING_SLUG }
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
  if (slug === "the-crown" || slug === "crown" || slug === "world") return GLOBAL_RANKING_SLUG;
  const modality = TITLE_ALIASES[slug];
  if (!modality) return null;
  const canonical = titleRankingSlug(modality);
  return canonical === slug ? null : canonical;
}

export function subrankingSlug(tag: string): string {
  return `sub-${normalizeHashtag(tag)}`;
}

function reservedRankingSlug(slug: string): boolean {
  return GLOBAL_ALIASES.has(slug) || TITLE_SLUGS.has(slug) || CANONICAL_TITLE_SLUGS.has(slug) || slug in TITLE_ALIASES;
}

/** League Spots stay public to view even though nobody else may create them. */
function canResolveSubrankingTag(tag: string, tags: ReadonlySet<string>): boolean {
  if (!tag || !isPublicSubrankingTag(tag)) return false;
  return isFamousSpotTag(tag) || tags.has(tag);
}

/**
 * Resolve `/rankings/[slug]` to Global Surfer of the Year, a modality, or an active sub-ranking.
 * `sub-[tag]` always means a sub-ranking. A bare tag is a sub-ranking only when it does not
 * collide with Global Surfer of the Year or a modality slug. Unknown slugs return null (404).
 * The six famous league Spots resolve at `/rankings/sub-<spot>` even though those names stay
 * reserved against user-created sub-rankings. Country names and other non-spot reserved tags stay 404.
 */
export function resolveRankingSlug(raw: string, activeTags: readonly string[] = []): ResolvedRankingSlug | null {
  const slug = decodeURIComponent(raw).trim().toLowerCase();
  if (!slug) return null;
  if (GLOBAL_ALIASES.has(slug) || slug === "the-crown" || slug === "crown") {
    return { kind: "global", slug: GLOBAL_RANKING_SLUG };
  }
  const aliased = TITLE_ALIASES[slug];
  if (aliased) return { kind: "title", slug: titleRankingSlug(aliased), modality: aliased };
  if (TITLE_SLUGS.has(slug)) return { kind: "title", slug: titleRankingSlug(slug), modality: slug };

  const tags = new Set(activeTags.map((tag) => normalizeHashtag(tag)).filter(Boolean));
  if (slug.startsWith("sub-")) {
    const tag = normalizeHashtag(slug.slice(4));
    if (!canResolveSubrankingTag(tag, tags)) return null;
    return { kind: "sub", slug: subrankingSlug(tag), tag };
  }
  const tag = normalizeHashtag(slug);
  if (canResolveSubrankingTag(tag, tags) && !reservedRankingSlug(tag)) {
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
