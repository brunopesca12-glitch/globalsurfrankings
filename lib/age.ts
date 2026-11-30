import { parseDateOnly } from "@/lib/category";

export const MINIMUM_AGE = 18;

export const UNDERAGE_MESSAGE = "You must be 18 or older to create an account.";

/** True when the person is at least `years` old on `today` (YYYY-MM-DD). */
export function meetsMinimumAge(birthIso: string, todayIso: string, years = MINIMUM_AGE): boolean {
  const birth = parseDateOnly(birthIso);
  const today = parseDateOnly(todayIso);
  if (!birth || !today) return false;
  if (birthIso >= todayIso) return false;
  let age = today.getUTCFullYear() - birth.getUTCFullYear();
  const month = today.getUTCMonth() - birth.getUTCMonth();
  if (month < 0 || (month === 0 && today.getUTCDate() < birth.getUTCDate())) age -= 1;
  return age >= years;
}
