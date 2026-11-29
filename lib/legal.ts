/** Bump this when the published Terms of Use change in a way that needs a new acceptance. */
export const TERMS_VERSION = "2026-11-29";

export const SURFER_LICENSE =
  "I am the surfer in this wave. I grant GSR a non-exclusive license to display, rank, and promote it. Authorship stays with me and with the filmer.";

export const FILMER_LICENSE =
  "I filmed this wave, or I have the filmer's permission. I grant GSR a non-exclusive license to display, rank, and promote it. Authorship stays with the surfer and the filmer.";

export const TERMS_REQUIRED = "Tick the box to agree to the Terms of Use.";

export function termsBoxChecked(value: FormDataEntryValue | string | null | undefined): boolean {
  return value === "on" || value === "yes" || value === "true";
}

export function termsStamp(now = new Date()): { termsAcceptedAt: Date; termsVersion: string } {
  return { termsAcceptedAt: now, termsVersion: TERMS_VERSION };
}

/** Adult signup. The account itself accepts the Terms. */
export function adultTermsAcceptance(now = new Date()): { termsAcceptedAt: Date; termsVersion: string } {
  return termsStamp(now);
}

/**
 * Minor signup. The checkbox is an acknowledgement only.
 * Terms acceptance is stored later on GuardianConsent, not on this account.
 */
export function minorAcknowledgement(now = new Date()): { minorAcknowledgedAt: Date } {
  return { minorAcknowledgedAt: now };
}

export const MINOR_ENTRY_ACK_EN = "I have read the Rules; my guardian accepted the Terms";
export const MINOR_ENTRY_ACK_PT = "Li as Regras; meu responsável aceitou os Termos";

/**
 * Adult entry: terms acceptance on the entry and on the account.
 * Minor entry: acknowledgement on the entry only. The account is not updated.
 */
export function entryLegalStamp(minor: boolean, now = new Date()) {
  if (minor) {
    return { entry: minorAcknowledgement(now), user: null };
  }
  const accepted = adultTermsAcceptance(now);
  return { entry: accepted, user: accepted };
}
