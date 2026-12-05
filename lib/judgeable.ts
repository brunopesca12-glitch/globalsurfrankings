import { ageBand, bandNeedsGuardian } from "@/lib/age";

/** A wave can be judged only before Monday publishes its place. A verdict is not reopened. */
export const JUDGEABLE_ENTRY_STATUSES = ["SUBMITTED"] as const;

export function isJudgeableEntryStatus(status: string): boolean {
  return status === "SUBMITTED";
}

export type DeskBallotView<T> = {
  ballot: T;
  status: string;
  entryStatus: string;
  current: boolean;
};

/**
 * Open ballots on the judge's desk. Earlier weeks come first, then this week.
 * A wave that already has a published place is not on the desk.
 */
export function visibleOpenBallots<T>(week: readonly DeskBallotView<T>[], earlier: readonly DeskBallotView<T>[]): T[] {
  return [...earlier, ...week]
    .filter((row) => row.status === "OPEN" && isJudgeableEntryStatus(row.entryStatus) && row.current)
    .map((row) => row.ballot);
}

/** An open ballot can be submitted only while its wave is still waiting for Monday. */
export function canSubmitOpenBallot(ballot: { status: string; entryStatus: string } | null): boolean {
  return ballot != null && ballot.status === "OPEN" && isJudgeableEntryStatus(ballot.entryStatus);
}

/**
 * What the queue reads about a wave's surfer to apply the guardian rule. "Active" is the
 * definition the code already uses everywhere: a GuardianConsent row with revokedAt null
 * (lib/monday.ts, app/actions/profile.ts, app/actions/entry.ts, app/actions/guardian.ts).
 */
export const ACTIVE_CONSENT_SELECT = { where: { revokedAt: null }, select: { id: true }, take: 1 } as const;

export const MINOR_CONSENT_SELECT = {
  select: {
    birthDate: true,
    user: { select: { guardianConsents: ACTIVE_CONSENT_SELECT } },
  },
} as const;

export type MinorConsentFacts = {
  birthDate: Date;
  user: { guardianConsents: { id: string }[] } | null;
} | null;

/**
 * A wave by a surfer who is under 18 today (São Paulo) and has no active guardian consent is
 * not offered to a judge. "Minor" is the same test the entry form uses (app/actions/entry.ts:240):
 * the age band needs a guardian. An adult, including a former minor, is never filtered here.
 */
export function minorWithoutActiveConsent(athlete: MinorConsentFacts, todayIso: string): boolean {
  if (!athlete) return false;
  const band = ageBand(athlete.birthDate.toISOString().slice(0, 10), todayIso);
  if (band == null || !bandNeedsGuardian(band)) return false;
  return (athlete.user?.guardianConsents.length ?? 0) === 0;
}

/**
 * Sealed waves the judge can still see and must watch as insertion neighbours.
 * Same rule as the stack tiles in loadJudgeStack: a minor without an active
 * guardian consent is hidden (S3) and stays SEALED, but is not part of the
 * visible set, the 10 s rule, or the weekly placement quota (Kai 16:31 S4).
 */
export function sealedStillInJudging<T extends { entry: { athlete: MinorConsentFacts } }>(
  rows: readonly T[],
  todayIso: string,
): T[] {
  return rows.filter((row) => !minorWithoutActiveConsent(row.entry.athlete, todayIso));
}
