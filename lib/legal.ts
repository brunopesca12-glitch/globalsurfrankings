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
