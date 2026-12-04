import { isSignupCountry } from "@/lib/signup-form";

/** Gender division and country /profile still has to collect. Signup values are not asked again. */
export function profileAsks(input: {
  sex: string | null | undefined;
  country: string | null | undefined;
}): { sex: boolean; country: boolean } {
  const code = (input.country ?? "").trim().toUpperCase();
  return {
    sex: input.sex !== "M" && input.sex !== "W",
    country: !isSignupCountry(code),
  };
}

/**
 * Country saved from the profile form. An empty field keeps the signup country.
 * An unknown code is refused so a blank post cannot wipe it.
 */
export function countryToSave(submitted: string | null | undefined, existing: string): string | null {
  const raw = (submitted ?? "").trim().toUpperCase();
  if (!raw) {
    const kept = existing.trim().toUpperCase();
    return isSignupCountry(kept) ? kept : null;
  }
  return isSignupCountry(raw) ? raw : null;
}

/**
 * Country written by the profile update.
 * A private profile (under 18, or not yet opted in) ignores whatever was posted.
 * A public profile ignores it when the form does not ask, because the stored code
 * is already a signup country. Only a missing country is taken from the form.
 * Returns null when a public profile still has no valid country after that.
 */
export function profileCountryUpdate(input: {
  publicProfile: boolean;
  existing: string;
  submitted: string | null | undefined;
}): string | null {
  if (!input.publicProfile) return input.existing;
  const kept = input.existing.trim().toUpperCase();
  if (isSignupCountry(kept)) return kept;
  return countryToSave(input.submitted, input.existing);
}
