import { probeInsertion } from "@/lib/binary-insertion";
import { minorVideoMayBeServed } from "@/lib/judge-access-policy";

export const PRIVATE_NO_STORE = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
} as const;

export type OpenPairBallot = {
  status: "OPEN" | "SEALED";
  entryId: string;
  boardEntryIds: readonly string[];
  lo: number;
  hi: number;
};

/** The drawn wave and the current comparison, only while the ballot is open. */
export function openPairEntryIds(ballot: OpenPairBallot): string[] {
  if (ballot.status !== "OPEN") return [];
  const ids = [ballot.entryId];
  const probe = probeInsertion({ lo: ballot.lo, hi: ballot.hi });
  if (probe.kind === "probe") {
    const paired = ballot.boardEntryIds[probe.index];
    if (paired) ids.push(paired);
  }
  return ids;
}

/** An open pair, or a wave this judge already placed on their own list. */
export function watchableEntryIds(ballot: OpenPairBallot): string[] {
  if (ballot.status === "SEALED") return [ballot.entryId];
  return openPairEntryIds(ballot);
}

/**
 * A judge may watch a wave on an open pair, or a wave already on their own list.
 * A minor view is logged. An adult view is not. A refusal is never logged.
 */
export function judgeVideoDecision(input: {
  entryId: string;
  minor: boolean;
  ballots: readonly OpenPairBallot[];
}): { status: 200 | 404; log: boolean; headers: typeof PRIVATE_NO_STORE } {
  const allowed = input.ballots.some((ballot) => watchableEntryIds(ballot).includes(input.entryId));
  if (!allowed) return { status: 404, log: false, headers: PRIVATE_NO_STORE };
  return { status: 200, log: input.minor, headers: PRIVATE_NO_STORE };
}

/** True only when the judge media route would send the video bytes. Adults are not blocked by a missing secret. */
export function judgeMediaWouldServe(input: {
  entryId: string;
  minor: boolean;
  ballots: readonly OpenPairBallot[];
  secret: string | null;
}): boolean {
  const decision = judgeVideoDecision(input);
  if (decision.status !== 200) return false;
  if (decision.log && !minorVideoMayBeServed(input.secret)) return false;
  return true;
}
