import { removalRetainUntil } from "@/lib/entry-removal";
import { retainUntil } from "@/lib/retention";

/** After a conduct decision, frames and the private original stay 30 days, then the purge may take them. */
export const DECIDED_FOOTAGE_DAYS = 30;

export type OpenCase = { userId: string; entryId: string | null };

export type HoldEntry = {
  id: string;
  athleteUserId: string;
  reviewStatus: string;
  unresolvedFlag: boolean;
};

/** A wave stays out of the purge while review, an unresolved flag, or an open conduct case covers it. */
export function heldEntryIds(entries: readonly HoldEntry[], openCases: readonly OpenCase[]): string[] {
  const accountWide = new Set(openCases.filter((row) => row.entryId == null).map((row) => row.userId));
  const byEntry = new Set(openCases.flatMap((row) => (row.entryId ? [row.entryId] : [])));
  return entries
    .filter(
      (entry) =>
        entry.reviewStatus === "PENDING_REVIEW" ||
        entry.unresolvedFlag ||
        accountWide.has(entry.athleteUserId) ||
        byEntry.has(entry.id),
    )
    .map((entry) => entry.id);
}

export function dueFootageWhere(now: Date, heldIds: readonly string[]) {
  return {
    retainUntil: { lte: now },
    ...(heldIds.length > 0 ? { entryId: { notIn: [...heldIds] } } : {}),
  };
}

export function decidedFootageUntil(decidedAt: Date): Date {
  return retainUntil(decidedAt, DECIDED_FOOTAGE_DAYS);
}

/** One click wins. A second click finds the case already decided and writes nothing. */
export function decisionClaimed(updatedRows: number): boolean {
  return updatedRows === 1;
}

/** Five calendar years, the same clock as the desk log. Not 5 × 365.25 days. */
export function banRecordUntil(decidedAt: Date): Date {
  return removalRetainUntil(decidedAt);
}

export type BanEntryHashes = {
  id: string;
  contentSha256: string | null;
  publicSha256: string | null;
  frameHashes: string[];
};

export type CaseClosePlan = {
  retainUntil: Date;
  removals: {
    entryId: string;
    contentSha256: string | null;
    publicSha256: string | null;
    frameHashes: string[];
    decidedAt: Date;
    purgeAfter: Date;
  }[];
};

/** A decision restamps footage to 30 days. Only a ban also writes the hash record, and that record has no picture. */
export function planCaseClose(input: {
  decision: "BAN" | "RESTORE";
  decidedAt: Date;
  entries: readonly BanEntryHashes[];
}): CaseClosePlan {
  const footageUntil = decidedFootageUntil(input.decidedAt);
  return {
    retainUntil: footageUntil,
    removals:
      input.decision === "BAN"
        ? input.entries.map((entry) => ({
            entryId: entry.id,
            contentSha256: entry.contentSha256,
            publicSha256: entry.publicSha256,
            frameHashes: [...entry.frameHashes],
            decidedAt: input.decidedAt,
            purgeAfter: banRecordUntil(input.decidedAt),
          }))
        : [],
  };
}
