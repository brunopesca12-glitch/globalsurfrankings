/**
 * Art. 22 §1–§3. Joining a sub-ranking stays free.
 * A member is a public athlete who carries the tag (the same count as listHashtagCounts).
 * The athlete being marked still counts until the tag falls.
 */

/** Art. 22 §1. Five or more members: 3 marks. Fewer than five: a strict majority of the members. */
export function removalThreshold(memberCount: number): number {
  if (!Number.isInteger(memberCount) || memberCount < 1) return Number.POSITIVE_INFINITY;
  if (memberCount < 5) return Math.floor(memberCount / 2) + 1;
  return 3;
}

/** True when the distinct marks now meet Art. 22 §1 for a sub-ranking of this size. */
export function marksDropTheTag(memberCount: number, distinctMarks: number): boolean {
  return distinctMarks >= removalThreshold(memberCount);
}

export type MarkRefusal = "self" | "not-member" | "no-wave" | "no-right" | "target" | "already";

/**
 * Why this mark is refused, or null when it can be stored.
 * `already` is the same member marking the same target again while that mark still counts.
 */
export function refuseMark(input: {
  markerIsMember: boolean;
  markerHasWave: boolean;
  markerHasRight: boolean;
  samePerson: boolean;
  alreadyMarked: boolean;
  targetIsMember: boolean;
}): MarkRefusal | null {
  if (input.samePerson) return "self";
  if (!input.markerIsMember) return "not-member";
  if (!input.markerHasRight) return "no-right";
  if (!input.markerHasWave) return "no-wave";
  if (!input.targetIsMember) return "target";
  if (input.alreadyMarked) return "already";
  return null;
}

/** Tags this athlete must not put back on their own profile while the removal stands. */
export function blockedRetag(submitted: readonly string[], fallen: readonly string[]): string[] {
  const blocked = new Set(fallen);
  return submitted.filter((tag) => blocked.has(tag));
}

/** Public-log `case` for a Keeper's decision on this removal (Art. 41). */
export function removalCaseId(tag: string, athleteId: string): string {
  return `subranking-removal:${tag}:${athleteId}`;
}

export type RemovalAppealView = {
  athleteId: string;
  displayName: string;
  slug: string;
  note: string;
  markers: { athleteId: string; displayName: string }[];
};

/** English sub-ranking page. Null from the loader when this person has nothing to do here. */
export type RemovalPanelView = {
  tag: string;
  members: { athleteId: string; displayName: string; slug: string; marked: boolean }[];
  canMark: boolean;
  member: boolean;
  markingRightRevoked: boolean;
  needsWave: boolean;
  fallen: null | { appeal: "none" | "pending" | "upheld" };
  keeper: null | { appeals: RemovalAppealView[] };
  canAppoint: boolean;
};
