import { normalizeHashtag } from "@/lib/leaderboard";
import { canonicalSubRanking } from "@/lib/subranking-picks";
import { isReservedSubrankingTag } from "@/lib/reserved-subranking-tags";

/**
 * Creating a sub-ranking (Bruno 10/12 11:01–11:12, ordem 12/12 parte B).
 * A sub-ranking is the hashtag an athlete carries on the profile (the page lists every tag a public athlete carries),
 * so creating one means carrying a tag nobody carries yet. It is visible to everyone from that moment, even with one surfer.
 *
 * (1) The name is compared with the existing ones first, and joining the existing one is offered.
 * (2) The comparison ignores case, accents and '#', using the same fold the profile saves hashtags with.
 * (3) A similar but different name is only a suggestion. It never blocks the creation.
 */

/** Same ceiling the profile form already applies to hashtags (app/actions/profile.ts slice(0, 8)). */
export const MAX_PROFILE_SUBRANKINGS = 8;
export const MIN_NAME_LENGTH = 2;
export const MAX_NAME_LENGTH = 30;
/** At most this many "similar" names are offered. */
export const MAX_SIMILAR = 5;

export type CreatePlan =
  | { kind: "invalid"; reason: "empty" | "short" | "long" | "reserved" }
  | { kind: "exists"; tag: string }
  | { kind: "new"; tag: string; similar: string[] };

/** Stored spelling of a typed name: the profile's own fold (lower case, no accents, no '#', letters and digits only). */
export function subRankingKey(raw: string): string {
  return normalizeHashtag(raw.replace(/#/g, ""));
}

/** Edit distance, capped: returns cap + 1 as soon as it is clear the distance exceeds `cap`. */
export function editDistance(a: string, b: string, cap = 3): number {
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const v = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + cost);
      row.push(v);
      if (v < best) best = v;
    }
    if (best > cap) return cap + 1;
    prev = row;
  }
  return prev[b.length]!;
}

/** Existing names that are close to `key` but not equal to it: one contains the other, or a typo or two apart. */
export function similarSubRankings(all: readonly string[], key: string): string[] {
  if (!key) return [];
  const allowed = key.length >= 8 ? 2 : key.length >= 4 ? 1 : 0;
  const scored: { tag: string; score: number }[] = [];
  for (const tag of all) {
    const other = subRankingKey(tag);
    if (!other || other === key) continue;
    const contains = Math.min(other.length, key.length) >= 4 && (other.includes(key) || key.includes(other));
    const distance = allowed > 0 ? editDistance(key, other, allowed) : allowed + 1;
    if (!contains && distance > allowed) continue;
    scored.push({ tag, score: contains ? 0.5 : distance });
  }
  return scored
    .sort((a, b) => a.score - b.score || a.tag.localeCompare(b.tag))
    .slice(0, MAX_SIMILAR)
    .map((item) => item.tag);
}

/** What typing `raw` would do, given every existing sub-ranking name. Pure: used by the page and, again, by the server action. */
export function planSubRankingCreate(all: readonly string[], raw: string): CreatePlan {
  const key = subRankingKey(typeof raw === "string" ? raw : "");
  if (!key) return { kind: "invalid", reason: "empty" };
  if (key.length < MIN_NAME_LENGTH) return { kind: "invalid", reason: "short" };
  if (key.length > MAX_NAME_LENGTH) return { kind: "invalid", reason: "long" };
  if (isReservedSubrankingTag(key)) return { kind: "invalid", reason: "reserved" };
  const existing = canonicalSubRanking(all, key);
  if (existing) return { kind: "exists", tag: existing };
  return { kind: "new", tag: key, similar: similarSubRankings(all, key) };
}

/** The athlete's tags after carrying `tag`: kept in order, no duplicate, or null when the profile is full. */
export function withSubRanking(own: readonly string[], tag: string): string[] | null {
  if (own.includes(tag)) return [...own];
  if (own.length >= MAX_PROFILE_SUBRANKINGS) return null;
  return [...own, tag];
}

/** RASCUNHO: new copy for creating a sub-ranking, until Bruno approves it. */
export function createCopy(locale: "en" | "pt") {
  const pt = locale === "pt";
  return {
    heading: pt ? "Criar um sub-ranking" : "Create a sub-ranking",
    label: pt ? "Nome do novo sub-ranking" : "Name of the new sub-ranking",
    placeholder: pt ? "#nome" : "#name",
    submit: pt ? "Criar" : "Create",
    hint: pt
      ? "Ele fica visível para todos desde o primeiro surfista, e você entra nele."
      : "It is visible to everyone from the first surfer, and you join it.",
    existsLead: (tag: string) => (pt ? `#${tag} já existe.` : `#${tag} already exists.`),
    join: (tag: string) => (pt ? `Entrar em #${tag}` : `Join #${tag}`),
    similarLead: pt ? "Nomes parecidos que já existem (só uma sugestão):" : "Similar names that already exist (only a suggestion):",
    createAnyway: (tag: string) => (pt ? `Criar #${tag} mesmo assim` : `Create #${tag} anyway`),
    created: (tag: string) => (pt ? `#${tag} criado. Você já está nele.` : `#${tag} created. You are on it.`),
    joined: (tag: string) => (pt ? `Você entrou em #${tag}.` : `You joined #${tag}.`),
    errors: {
      empty: pt ? "Digite um nome." : "Type a name.",
      short: pt ? "O nome precisa de pelo menos 2 letras ou números." : "The name needs at least 2 letters or numbers.",
      long: pt ? "O nome pode ter até 30 letras ou números." : "The name can have up to 30 letters or numbers.",
      reserved: pt
        ? "That name is reserved. Country names, divisions, modalities, and major surf or commercial brands cannot be used as sub-ranking tags."
        : "That name is reserved. Country names, divisions, modalities, and major surf or commercial brands cannot be used as sub-ranking tags.",
      signIn: pt ? "Entre na sua conta para criar um sub-ranking." : "Sign in to create a sub-ranking.",
      noProfile: pt
        ? "Só um perfil de atleta adulto, com perfil público, cria ou entra em sub-rankings."
        : "Only an adult athlete with a public profile can create or join sub-rankings.",
      full: pt
        ? `Seu perfil já carrega ${MAX_PROFILE_SUBRANKINGS} sub-rankings, o máximo. Remova um no perfil.`
        : `Your profile already carries ${MAX_PROFILE_SUBRANKINGS} sub-rankings, the maximum. Remove one on your profile.`,
      removed: pt
        ? "Esse sub-ranking retirou a sua tag. Você não pode colocá-la de volta sozinho."
        : "This sub-ranking removed your tag. You cannot put it back yourself.",
      failed: pt ? "Não deu para criar agora. Tente de novo." : "Could not create it right now. Try again.",
    },
  };
}
