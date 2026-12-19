import { termsBoxChecked } from "@/lib/legal";

const DECLARATION_FACTS_EN =
  "I declare that I am the surfer riding this wave, I hold the rights to this footage, and the wave was ridden during the current season.";
const DECLARATION_FACTS_PT =
  "Declaro que sou o surfista nesta onda, tenho os direitos sobre estas imagens e a onda foi surfada na temporada corrente.";

/** An adult accepts the Terms. A minor has read them; the guardian accepts. */
export const DECLARATION_TERMS_EN = "I accept the Terms and Rules.";
export const DECLARATION_TERMS_MINOR_EN = "I have read the Terms and Rules.";
export const DECLARATION_TERMS_PT = "Aceito os Termos e as Regras.";
export const DECLARATION_TERMS_MINOR_PT = "Li os Termos e Regras.";

/** Constitution Art. 8, plus the Terms sentence. One box, one sentence. */
export const DECLARATION_EN = `${DECLARATION_FACTS_EN} ${DECLARATION_TERMS_EN}`;
export const DECLARATION_PT = `${DECLARATION_FACTS_PT} ${DECLARATION_TERMS_PT}`;
export const DECLARATION_MINOR_EN = `${DECLARATION_FACTS_EN} ${DECLARATION_TERMS_MINOR_EN}`;
export const DECLARATION_MINOR_PT = `${DECLARATION_FACTS_PT} ${DECLARATION_TERMS_MINOR_PT}`;

/** The sentence shown on the entry form. Bump when that sentence changes. */
export const CONFIRMATION_VERSION = "2026-12-15";

export const DECLARATION_REQUIRED = "Tick the declaration before the wave can be entered.";
export const DECLARATION_REQUIRED_PT = "Marque a declaração antes de inscrever a onda.";

/** Shown next to the entry declaration. The stored Art. 8 sentence stays the checkbox label. */
export const SEASON_BAN_REMINDER_EN =
  "Confirm this wave was surfed in the current season. Submitting an old or fraudulent wave voids the wave and its points and leads to a one-year ban.";
export const SEASON_BAN_REMINDER_PT =
  "Confirme que esta onda foi surfada na temporada corrente. Enviar uma onda antiga ou fraudulenta anula a onda e os seus pontos e leva a um banimento de um ano.";

export function seasonBanReminder(locale: "en" | "pt"): string {
  return locale === "pt" ? SEASON_BAN_REMINDER_PT : SEASON_BAN_REMINDER_EN;
}

export function declarationText(locale: "en" | "pt", minor = false): string {
  if (minor) return locale === "pt" ? DECLARATION_MINOR_PT : DECLARATION_MINOR_EN;
  return locale === "pt" ? DECLARATION_PT : DECLARATION_EN;
}

/**
 * The line that was shown. One sentence covers all four stored confirmations.
 * A minor's closing sentence says they have read the Terms. An adult accepts them.
 */
export function confirmationLabel(input: {
  n: 1 | 2 | 3 | 4;
  locale: "en" | "pt";
  minor: boolean;
}): string {
  return declarationText(input.locale, input.minor);
}

export function confirmationRecord(input: { locale: "en" | "pt"; minor: boolean; at: Date }) {
  const text = confirmationLabel({ n: 1, locale: input.locale, minor: input.minor });
  return {
    confirmationVersion: CONFIRMATION_VERSION,
    surferConfirmedAt: input.at,
    surferConfirmationText: text,
    unpublishedConfirmedAt: input.at,
    unpublishedConfirmationText: text,
    ownerConfirmedAt: input.at,
    ownerConfirmationText: text,
    windowConfirmedAt: input.at,
    windowConfirmationText: text,
  };
}

type Field = FormDataEntryValue | string | null | undefined;

/** The entry stands only when the single declaration box is ticked. */
export function entryConfirmationDecision(fields: {
  declaration: Field;
  locale?: "en" | "pt";
}): { ok: true } | { ok: false; message: string } {
  if (termsBoxChecked(fields.declaration)) return { ok: true };
  return {
    ok: false,
    message: fields.locale === "pt" ? DECLARATION_REQUIRED_PT : DECLARATION_REQUIRED,
  };
}
