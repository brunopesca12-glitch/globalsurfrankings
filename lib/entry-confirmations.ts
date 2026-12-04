import { termsBoxChecked } from "@/lib/legal";

/** Constitution Art. 8, plus acceptance of the Terms and the Rules. One box, one sentence. */
export const DECLARATION_EN =
  "I declare that I am the surfer riding this wave, I hold the rights to this footage, the wave was ridden during the current season, and the footage is unpublished. I accept the Terms and Rules.";
export const DECLARATION_PT =
  "Declaro que sou o surfista nesta onda, tenho os direitos sobre estas imagens, a onda foi surfada na temporada corrente e as imagens são inéditas. Aceito os Termos e as Regras.";

/** The sentence shown on the entry form. Bump when that sentence changes. */
export const CONFIRMATION_VERSION = "2026-12-04";

export const DECLARATION_REQUIRED = "Tick the declaration before the wave can be entered.";
export const DECLARATION_REQUIRED_PT = "Marque a declaração antes de inscrever a onda.";

export function declarationText(locale: "en" | "pt"): string {
  return locale === "pt" ? DECLARATION_PT : DECLARATION_EN;
}

/**
 * The line that was shown. One sentence covers all four stored confirmations,
 * for an adult and for a minor.
 */
export function confirmationLabel(input: {
  n: 1 | 2 | 3 | 4;
  locale: "en" | "pt";
  minor: boolean;
}): string {
  return declarationText(input.locale);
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
