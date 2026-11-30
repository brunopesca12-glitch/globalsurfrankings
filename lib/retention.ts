export const DEFAULT_ORIGINAL_RETENTION_DAYS = 90;
/** Private originals for a surfer under 18. */
export const MINOR_ORIGINAL_RETENTION_DAYS = 30;
export const DEFAULT_DEFENSE_DAYS = 7;
/** Underage and third-party waves: the account and its video are deleted by the compliance cron within this many days. */
export const ACCOUNT_ERASURE_DAYS = 15;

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

/** A ban, or annulling the wave, waits until the defense is filed or the window has ended. */
export function defenseDecisionAllowed(row: { defenseDueAt: Date; defenseAt: Date | null }, now = new Date()): boolean {
  if (row.defenseAt != null) return true;
  return now.getTime() >= row.defenseDueAt.getTime();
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

export type StoredWaveHashes = {
  contentSha256: string | null;
  publicSha256: string | null;
};

/**
 * Deleting the private original leaves both content hashes on the entry.
 * A later upload of the original, or of the remuxed public file, still matches.
 */
export function hashesAfterOriginalPurge(hashes: StoredWaveHashes): StoredWaveHashes {
  return { contentSha256: hashes.contentSha256, publicSha256: hashes.publicSha256 };
}
