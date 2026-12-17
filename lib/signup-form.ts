import { BIRTH_DATE_MESSAGE, GUARDIAN_EMAIL_MESSAGE } from "@/lib/age";
import { COUNTRY_CODES } from "@/lib/countries";
import { copy } from "@/lib/i18n";
import { TERMS_REQUIRED } from "@/lib/legal";
import type { Locale } from "@/lib/locale-path";
import { UNDERAGE_AT_13, UNDERAGE_AT_18 } from "@/lib/min-age";
import { NICKNAME_MESSAGE } from "@/lib/nickname";

/** English sentence returned by `register` when the email is already in use. */
export const EMAIL_TAKEN = "An account with that email already exists.";

/** English sentence returned by `register` when no gender division was chosen. */
export const GENDER_REQUIRED = "Choose a gender division (Men / Women).";

/** English sentence returned by `register` when the country is empty or not on the ISO list. */
export const COUNTRY_REQUIRED = "Select a country.";

export const CHECK_FIELDS = "Check the fields. The password needs 8 characters.";
export const GUARDIAN_UNDER_18 = "That guardian email belongs to an account under 18.";
export const WALLET_MISMATCH = "That wallet address does not match the network. Paste the public address only.";
export const RULES_REQUIRED = "Tick the box to agree to the competition rules.";
export const TIES_REQUIRED = "Tick the ties notice before creating the account.";
export const SIGN_IN_FAILED = "Account created, but sign-in failed. Try signing in.";

const ISO_CODES: ReadonlySet<string> = new Set(COUNTRY_CODES);

/** True when `code` is already an uppercase ISO 3166-1 alpha-2 code from the signup list. */
export function isSignupCountry(code: string): boolean {
  return ISO_CODES.has(code);
}

/** Fields the sign-up form keeps after a refusal. The password is never one of them. */
export type SignupFieldValues = {
  displayName: string;
  email: string;
  birthDate: string;
  sex: "M" | "W" | "";
  country: string;
  guardianEmail: string;
};

export function signupFieldValues(formData: FormData): SignupFieldValues {
  const sex = formData.get("sex");
  const country = String(formData.get("country") ?? "").trim().toUpperCase();
  return {
    displayName: String(formData.get("displayName") ?? ""),
    email: String(formData.get("email") ?? ""),
    birthDate: String(formData.get("birthDate") ?? ""),
    sex: sex === "M" || sex === "W" ? sex : "",
    country: isSignupCountry(country) ? country : "",
    guardianEmail: String(formData.get("guardianEmail") ?? ""),
  };
}

/**
 * `register` returns English. On /pt the form shows Portuguese for every refusal
 * this signup can produce, so a Portuguese page does not print an English error.
 */
export function signupShownError(message: string | null, locale: Locale): string | null {
  if (!message) return null;
  if (locale !== "pt") return message;
  const t = copy("pt");
  const known: Record<string, string> = {
    [EMAIL_TAKEN]: t.emailTaken,
    [GENDER_REQUIRED]: t.genderRequired,
    [COUNTRY_REQUIRED]: t.countryRequired,
    [CHECK_FIELDS]: t.signupCheckFields,
    [BIRTH_DATE_MESSAGE]: t.signupBirthInvalid,
    [GUARDIAN_EMAIL_MESSAGE]: t.signupGuardianEmail,
    [NICKNAME_MESSAGE]: t.signupNickname,
    [GUARDIAN_UNDER_18]: t.signupGuardianMinor,
    [WALLET_MISMATCH]: t.signupWallet,
    [RULES_REQUIRED]: t.signupRules,
    [TIES_REQUIRED]: "Marque o aviso de vínculos antes de criar a conta.",
    [TERMS_REQUIRED]: t.signupTerms,
    [SIGN_IN_FAILED]: t.signupSignInFailed,
  };
  const translated = known[message];
  if (translated) return translated;
  return message
    .replace(UNDERAGE_AT_13, "Você precisa ter 13 anos ou mais para criar uma conta.")
    .replace(UNDERAGE_AT_18, "Você precisa ter 18 anos ou mais para criar uma conta.")
    .replace(" Try again in an hour.", " Tente de novo em uma hora.");
}
