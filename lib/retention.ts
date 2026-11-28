export const DEFAULT_ORIGINAL_RETENTION_DAYS = 90;
export const DEFAULT_DEFENSE_DAYS = 7;

/**
 * How long a private original (the file that may contain GPS) is kept.
 * The public copy has no location metadata and is not on this clock.
 */
export function originalRetentionDays(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.GSR_ORIGINAL_RETENTION_DAYS?.trim();
  if (!raw) return DEFAULT_ORIGINAL_RETENTION_DAYS;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) return DEFAULT_ORIGINAL_RETENTION_DAYS;
  return value;
}

export function defenseWindowDays(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.GSR_DEFENSE_DAYS?.trim();
  if (!raw) return DEFAULT_DEFENSE_DAYS;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) return DEFAULT_DEFENSE_DAYS;
  return value;
}

export function retainUntil(storedAt: Date, days: number): Date {
  return new Date(storedAt.getTime() + days * 86_400_000);
}
