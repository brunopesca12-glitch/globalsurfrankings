import { emptyPresenterSeat, readFoundingPresenter } from "@/lib/founding-presenter";
import type { EnvelopeSponsors } from "@/lib/envelope-layers";

function clean(value: string | null | undefined): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function readJsonMap(raw: string | undefined): Record<string, unknown> {
  if (!raw?.trim()) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Modality Presenter for one modality, from GSR_MODALITY_SPONSORS JSON `{ "pool-tube": "Brand" }`. Empty at launch. */
export function readModalitySponsor(themeSlug: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const value = readJsonMap(env.GSR_MODALITY_SPONSORS)[themeSlug];
  const name = typeof value === "string" ? clean(value) : "";
  return name && !emptyPresenterSeat(name) ? name.slice(0, 80) : null;
}

export type SubRankingSponsor = { name: string; sponsor: string };

/**
 * Sub-ranking sponsor, from GSR_SUBRANKING_SPONSORS JSON
 * `{ "saopaulosurfclub": { "name": "Pacific Line Surf Club", "sponsor": "Brand" } }`.
 * Empty at launch. The extra card is used only when a wave is shown inside that sponsored sub-ranking.
 */
export function readSubRankingSponsor(tag: string | null | undefined, env: NodeJS.ProcessEnv = process.env): SubRankingSponsor | null {
  const key = clean(tag).toLowerCase();
  if (!key) return null;
  const value = readJsonMap(env.GSR_SUBRANKING_SPONSORS)[key] ?? readJsonMap(env.GSR_SUBRANKING_SPONSORS)[clean(tag)];
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as { name?: unknown; sponsor?: unknown };
  const name = typeof record.name === "string" ? clean(record.name) : "";
  const sponsor = typeof record.sponsor === "string" ? clean(record.sponsor) : "";
  if (!name || !sponsor || emptyPresenterSeat(sponsor)) return null;
  return { name: name.slice(0, 80), sponsor: sponsor.slice(0, 80) };
}

/** Sponsor slots for one envelope. Stored downloads stay on the main ranking (no sub-ranking card). */
export function envelopeSponsorsFor(input: {
  themeSlug: string;
  subRankingTag?: string | null;
  context?: "main" | "sub-ranking";
  env?: NodeJS.ProcessEnv;
}): EnvelopeSponsors {
  const env = input.env ?? process.env;
  const founding = readFoundingPresenter(env);
  const sponsors: EnvelopeSponsors = {
    modalitySponsor: readModalitySponsor(input.themeSlug, env),
    leaderboardSponsor: founding?.name ?? null,
  };
  if (input.context === "sub-ranking") {
    sponsors.subRanking = readSubRankingSponsor(input.subRankingTag, env);
  }
  return sponsors;
}
