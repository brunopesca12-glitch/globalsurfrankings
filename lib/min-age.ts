/** Account floor. 0 is no floor. 13 keeps the guardian flow. 18 refuses anyone younger. */
export type MinimumAge = 0 | 13 | 18;

export const UNDERAGE_AT_13 = "You must be 13 or older to create an account.";
export const UNDERAGE_AT_18 = "You must be 18 or older to create an account.";

/**
 * No floor: empty, 0, 00, or the words none and nenhum in any case.
 * 13 and 18 are the other accepted values.
 * Anything else is invalid and fails closed to 18.
 */
export function parseMinimumAge(
  raw: string | undefined | null,
  warn: (message: string) => void = console.warn,
): MinimumAge {
  const text = (raw ?? "").trim();
  const key = text.toLowerCase();
  if (key === "" || key === "0" || key === "00" || key === "none" || key === "nenhum") return 0;
  if (text === "13") return 13;
  if (text === "18") return 18;
  warn(`GSR_MIN_AGE must be 0, 13, 18, none, or nenhum. "${text}" is not allowed, so the minimum age is 18.`);
  return 18;
}

/** Server-side read. Pass this value into every age threshold. */
export function readMinimumAge(env: NodeJS.ProcessEnv = process.env): MinimumAge {
  return parseMinimumAge(env.GSR_MIN_AGE);
}

export function guardiansOpen(minAge: MinimumAge): boolean {
  return minAge !== 18;
}

export function underageMessage(minAge: MinimumAge): string {
  return minAge === 18 ? UNDERAGE_AT_18 : UNDERAGE_AT_13;
}

export function underageLock(minAge: MinimumAge): string {
  return `${underageMessage(minAge)} Try again in an hour.`;
}
