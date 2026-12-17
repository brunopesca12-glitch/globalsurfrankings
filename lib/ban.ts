/** Art. 38. A ban lasts one year, then the account can sign in again. */

export function addOneYear(from: Date): Date {
  const until = new Date(from.getTime());
  until.setUTCFullYear(until.getUTCFullYear() + 1);
  return until;
}

/**
 * A ban is in force until `bannedUntil`, or until one year after `bannedAt` when the
 * expiry was not stored. A null ban is not a ban. The expiry instant itself is open.
 */
export function isUserCurrentlyBanned(
  user: { bannedAt?: Date | null; bannedUntil?: Date | null },
  now = new Date(),
): boolean {
  const until = user.bannedUntil ?? (user.bannedAt ? addOneYear(user.bannedAt) : null);
  if (!until) return false;
  return now.getTime() < until.getTime();
}
