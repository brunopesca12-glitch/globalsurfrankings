import { termsBoxChecked } from "@/lib/legal";

/** Placeholder until Compliance writes the final sentence. */
const marker = (n: 1 | 2 | 3 | 4) => `[CONFIRMAÇÃO ${n} — redação final do Compliance]` as const;

export const CONFIRMATION_1_EN = marker(1);
export const CONFIRMATION_1_PT = marker(1);
export const CONFIRMATION_1_MINOR_EN = marker(1);
export const CONFIRMATION_1_MINOR_PT = marker(1);
export const CONFIRMATION_2_EN = marker(2);
export const CONFIRMATION_2_PT = marker(2);
export const CONFIRMATION_2_MINOR_EN = marker(2);
export const CONFIRMATION_2_MINOR_PT = marker(2);
export const CONFIRMATION_3_EN = marker(3);
export const CONFIRMATION_3_PT = marker(3);
export const CONFIRMATION_3_MINOR_EN = marker(3);
export const CONFIRMATION_3_MINOR_PT = marker(3);
export const CONFIRMATION_4_EN = marker(4);
export const CONFIRMATION_4_PT = marker(4);
export const CONFIRMATION_4_MINOR_EN = marker(4);
export const CONFIRMATION_4_MINOR_PT = marker(4);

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
}): { ok: true } | { ok: false; message: string } {
  const surfer = termsBoxChecked(fields.surfer);
  const unpublished = termsBoxChecked(fields.unpublished);
  const owner = termsBoxChecked(fields.owner);
  const window = termsBoxChecked(fields.window);
  if (surfer && unpublished && owner && window) return { ok: true };
  const filmerOnly = termsBoxChecked(fields.filmer) && !owner && !window;
  if (filmerOnly) return { ok: false, message: OLD_ENTRY_FORM_REFUSAL };
  return { ok: false, message: CONFIRMATIONS_REQUIRED };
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
