import { termsBoxChecked } from "@/lib/legal";

export const CONFIRMATION_1_EN = "I am the surfer in this wave.";
export const CONFIRMATION_1_PT = "Sou eu o surfista nesta onda.";
export const CONFIRMATION_1_MINOR_EN = CONFIRMATION_1_EN;
export const CONFIRMATION_1_MINOR_PT = CONFIRMATION_1_PT;
export const CONFIRMATION_2_EN = "This wave is unpublished: I have not posted it anywhere else.";
export const CONFIRMATION_2_PT = "Esta onda é inédita: não publiquei em nenhum outro lugar.";
export const CONFIRMATION_2_MINOR_EN = CONFIRMATION_2_EN;
export const CONFIRMATION_2_MINOR_PT = CONFIRMATION_2_PT;
export const CONFIRMATION_3_EN = "I own this footage.";
export const CONFIRMATION_3_PT = "Sou o proprietário destas imagens.";
export const CONFIRMATION_3_MINOR_EN = CONFIRMATION_3_EN;
export const CONFIRMATION_3_MINOR_PT = CONFIRMATION_3_PT;
export const CONFIRMATION_4_EN = "I surfed this wave within this contest's window.";
export const CONFIRMATION_4_PT = "Surfei esta onda dentro da janela deste campeonato.";
export const CONFIRMATION_4_MINOR_EN = CONFIRMATION_4_EN;
export const CONFIRMATION_4_MINOR_PT = CONFIRMATION_4_PT;

/** The set of four lines approved on 30 Nov 2026. Bump when those lines change. */
export const CONFIRMATION_VERSION = "2026-11-30";

export function confirmationRecord(input: { locale: "en" | "pt"; minor: boolean; at: Date }) {
  return {
    confirmationVersion: CONFIRMATION_VERSION,
    surferConfirmedAt: input.at,
    surferConfirmationText: confirmationLabel({ n: 1, locale: input.locale, minor: input.minor }),
    unpublishedConfirmedAt: input.at,
    unpublishedConfirmationText: confirmationLabel({ n: 2, locale: input.locale, minor: input.minor }),
    ownerConfirmedAt: input.at,
    ownerConfirmationText: confirmationLabel({ n: 3, locale: input.locale, minor: input.minor }),
    windowConfirmedAt: input.at,
    windowConfirmationText: confirmationLabel({ n: 4, locale: input.locale, minor: input.minor }),
  };
}

export const OLD_ENTRY_FORM_REFUSAL =
  "This entry form is out of date. Confirm that you are the surfer, that the wave is unpublished, that you own the image, and that it was surfed in this championship window. The older filmer box is not enough.";

export const CONFIRMATIONS_REQUIRED = "Tick all four confirmations before the wave can be entered.";

type Field = FormDataEntryValue | string | null | undefined;

export function entryConfirmationDecision(fields: {
  surfer: Field;
  unpublished: Field;
  owner: Field;
  window: Field;
  filmer?: Field;
  locale?: "en" | "pt";
}): { ok: true } | { ok: false; message: string } {
  const surfer = termsBoxChecked(fields.surfer);
  const unpublished = termsBoxChecked(fields.unpublished);
  const owner = termsBoxChecked(fields.owner);
  const window = termsBoxChecked(fields.window);
  if (surfer && unpublished && owner && window) return { ok: true };
  const filmerOnly = termsBoxChecked(fields.filmer) && !owner && !window;
  const pt = fields.locale === "pt";
  if (filmerOnly) {
    return {
      ok: false,
      message: pt
        ? "Este formulário de inscrição está desatualizado. Confirme que você é o surfista, que a onda é inédita, que a imagem é sua e que foi surfada nesta janela do campeonato. A caixa antiga de quem filmou não basta."
        : OLD_ENTRY_FORM_REFUSAL,
    };
  }
  return {
    ok: false,
    message: pt
      ? "Marque as quatro confirmações antes de inscrever a onda."
      : CONFIRMATIONS_REQUIRED,
  };
}

export function confirmationLabel(input: {
  n: 1 | 2 | 3 | 4;
  locale: "en" | "pt";
  minor: boolean;
}): string {
  const table = {
    1: {
      en: input.minor ? CONFIRMATION_1_MINOR_EN : CONFIRMATION_1_EN,
      pt: input.minor ? CONFIRMATION_1_MINOR_PT : CONFIRMATION_1_PT,
    },
    2: {
      en: input.minor ? CONFIRMATION_2_MINOR_EN : CONFIRMATION_2_EN,
      pt: input.minor ? CONFIRMATION_2_MINOR_PT : CONFIRMATION_2_PT,
    },
    3: {
      en: input.minor ? CONFIRMATION_3_MINOR_EN : CONFIRMATION_3_EN,
      pt: input.minor ? CONFIRMATION_3_MINOR_PT : CONFIRMATION_3_PT,
    },
    4: {
      en: input.minor ? CONFIRMATION_4_MINOR_EN : CONFIRMATION_4_EN,
      pt: input.minor ? CONFIRMATION_4_MINOR_PT : CONFIRMATION_4_PT,
    },
  } as const;
  return table[input.n][input.locale];
}
