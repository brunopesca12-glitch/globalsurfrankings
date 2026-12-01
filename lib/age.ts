import { ageOn, parseDateOnly } from "@/lib/category";
import { readMinimumAge, underageMessage, type MinimumAge } from "@/lib/min-age";
import { appNow } from "@/lib/qa-clock";

/** Calendar day in Brasília. Brazil has no daylight saving, so this is UTC−3. */
export function saoPauloToday(now = appNow()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Birth date that is exactly `years` old on `todayIso`, including that birthday. */
export function birthIsoForAge(years: number, todayIso: string): string {
  const year = Number(todayIso.slice(0, 4)) - years;
  const iso = `${year}${todayIso.slice(4)}`;
  if (parseDateOnly(iso)) return iso;
  return `${year}-02-28`;
}

export const MINIMUM_AGE = 13;
export const ADULT_AGE = 18;

export const UNDERAGE_MESSAGE = underageMessage(13);
export const GUARDIAN_EMAIL_MESSAGE =
  "Ages 13 to 17 need a guardian's email, and it has to be different from yours.";
export const BIRTH_DATE_MESSAGE = "Enter a valid date of birth.";

/** Signup and ongoing checks use these four bands. */
export type AgeBand = "under-13" | "13-15" | "16-17" | "18+";

/** Completed years on `todayIso`. Null when the date is missing or not in the past. */
export function completedYears(birthIso: string, todayIso: string): number | null {
  const birth = parseDateOnly(birthIso);
  const today = parseDateOnly(todayIso);
  if (!birth || !today) return null;
  if (birthIso >= todayIso) return null;
  return ageOn(birth, today);
}

/** Band of a person on `onIso`. Age 13, 16, and 18 begin on the birthday. */
export function ageBand(birthIso: string, onIso: string): AgeBand | null {
  const age = completedYears(birthIso, onIso);
  if (age == null) return null;
  if (age < MINIMUM_AGE) return "under-13";
  if (age <= 15) return "13-15";
  if (age < ADULT_AGE) return "16-17";
  return "18+";
}

/**
 * 13–17 need a guardian. Under 13 is on this path only when the floor is 0.
 * With GSR_MIN_AGE=13, signup refuses under 13 and does not open a guardian account.
 */
export function bandNeedsGuardian(band: AgeBand): boolean {
  return band === "under-13" || band === "13-15" || band === "16-17";
}

/** Guardian email is only for 13–17, and for under 13 only when there is no floor. A floor of 13 refuses under 13. */
export function signupCollectsGuardian(band: AgeBand | null, minAge: MinimumAge): boolean {
  if (band == null || band === "18+") return false;
  if (minAge === 18) return false;
  if (band === "under-13" && minAge !== 0) return false;
  return true;
}

/** Entry and upload both use this. Pass `minAge` in tests; otherwise the flag is read. */
export function accountAgeGate(input: {
  birthIso: string;
  todayIso: string;
  minAge?: MinimumAge;
}): { ok: true } | { ok: false; error: string } {
  const minAge = input.minAge ?? readMinimumAge();
  if (!meetsMinimumAge(input.birthIso, input.todayIso, minAge)) {
    return { ok: false, error: underageMessage(minAge) };
  }
  return { ok: true };
}

/** True when the person is at least `years` old on `today` (YYYY-MM-DD). Omitted years use `readMinimumAge`. */
export function meetsMinimumAge(birthIso: string, todayIso: string, years: number = readMinimumAge()): boolean {
  const age = completedYears(birthIso, todayIso);
  return age != null && age >= years;
}

export function guardianEmailError(userEmail: string, guardianEmail: string): string | null {
  const guardian = guardianEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardian) || guardian.length > 120) return GUARDIAN_EMAIL_MESSAGE;
  if (guardian === userEmail.trim().toLowerCase()) return GUARDIAN_EMAIL_MESSAGE;
  return null;
}

export type SignupDecision =
  | { ok: true; band: "under-13" | "13-15" | "16-17"; pending: true; guardianEmail: string }
  | { ok: true; band: "18+"; pending: false; guardianEmail: null }
  | { ok: false; error: string };

/**
 * Age for signup is the age on `todayIso` (the signup date).
 * 13–15 and 16–17 need a guardian. With no floor, under 13 does too. 18+ is a normal account.
 */
export function decideSignup(input: {
  birthIso: string;
  todayIso: string;
  email: string;
  guardianEmail?: string | null;
  /** From `readMinimumAge`. Omitted reads the flag, so the floor is not hardcoded. */
  minAge?: MinimumAge;
}): SignupDecision {
  const minAge = input.minAge ?? readMinimumAge();
  const years = completedYears(input.birthIso, input.todayIso);
  if (years == null) return { ok: false, error: BIRTH_DATE_MESSAGE };
  if (minAge !== 0 && years < minAge) return { ok: false, error: underageMessage(minAge) };
  if (years >= ADULT_AGE) return { ok: true, band: "18+", pending: false, guardianEmail: null };
  const band = ageBand(input.birthIso, input.todayIso);
  if (band === "under-13" && minAge !== 0) return { ok: false, error: underageMessage(minAge) };
  if (band !== "under-13" && band !== "13-15" && band !== "16-17") return { ok: false, error: underageMessage(minAge) };
  const guardianError = guardianEmailError(input.email, input.guardianEmail ?? "");
  if (guardianError) return { ok: false, error: guardianError };
  return {
    ok: true,
    band,
    pending: true,
    guardianEmail: (input.guardianEmail ?? "").trim().toLowerCase(),
  };
}

/** Fields stored before a guardian accepts. Nothing else from the form is kept. */
export const MINOR_SIGNUP_FIELDS = ["email", "password", "birthDate", "nickname", "guardianEmail"] as const;
