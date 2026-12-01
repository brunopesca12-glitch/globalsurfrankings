import { ageBand } from "@/lib/age";

/** Season One title. One category: the biggest wave the surfer paddled in. */
export const BIG_WAVE_SLUG = "biggest-paddle-in";

export const BIG_WAVE_NAME = "Biggest Paddle-In Wave";

/** Shown on the title page, the rules, and the entry form. */
export const BIG_WAVE_NOTE =
  "Paddle-in only. No tow-in. Judged on the biggest paddled wave. 18 or older.";

/** Portuguese of BIG_WAVE_NOTE. The English constant stays for the English pages. */
export const BIG_WAVE_NOTE_PT =
  "Só por remada. Sem reboque. Julgada pela maior onda remada. 18 anos ou mais.";

export const BIG_WAVE_UNDERAGE_MESSAGE = "Biggest Paddle-In Wave is for surfers who are 18 or older.";

export function isBigWaveModality(slug: string | null | undefined): boolean {
  return (slug ?? "").trim().toLowerCase() === BIG_WAVE_SLUG;
}

/** Age is the age on `onIso` (signup day, or the day the wave is submitted). */
export function bigWaveDecision(input: {
  birthIso: string;
  onIso: string;
  modality: string | null | undefined;
}): { ok: true } | { ok: false; error: string } {
  if (!isBigWaveModality(input.modality)) return { ok: true };
  const band = ageBand(input.birthIso, input.onIso);
  if (band === "18+") return { ok: true };
  return { ok: false, error: BIG_WAVE_UNDERAGE_MESSAGE };
}

export function bigWaveEnrollment(input: {
  birthIso: string;
  onIso: string;
  requested: boolean;
}): { ok: true; enrolled: boolean } | { ok: false; error: string } {
  if (!input.requested) return { ok: true, enrolled: false };
  const gate = bigWaveDecision({
    birthIso: input.birthIso,
    onIso: input.onIso,
    modality: BIG_WAVE_SLUG,
  });
  if (!gate.ok) return gate;
  return { ok: true, enrolled: true };
}

export function visibleModalities<T extends { slug: string }>(
  themes: readonly T[],
  birthIso: string,
  onIso: string,
): T[] {
  return themes.filter((theme) => bigWaveDecision({ birthIso, onIso, modality: theme.slug }).ok);
}

/** Theme sent with a direct upload. The pathname is checked so a crafted call cannot skip the form. */
export function modalityFromUpload(pathname: string, clientPayload: string | null | undefined): string | null {
  const payload = (clientPayload ?? "").trim();
  if (payload) {
    try {
      const parsed = JSON.parse(payload) as { theme?: unknown };
      if (typeof parsed.theme === "string" && parsed.theme.trim()) return parsed.theme.trim();
    } catch {
      return payload;
    }
  }
  if (pathname.toLowerCase().includes(BIG_WAVE_SLUG)) return BIG_WAVE_SLUG;
  return null;
}
