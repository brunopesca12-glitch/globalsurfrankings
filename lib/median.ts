export const COLLEGES = ["LEGENDS", "PROFESSIONALS", "CHAMBER", "RANKED", "PUBLIC"] as const;
export type College = (typeof COLLEGES)[number];

/** Colleges dropped, in order, only when two waves still share a place. */
export const TIE_DROP = ["PUBLIC", "RANKED", "CHAMBER", "PROFESSIONALS"] as const;

/**
 * Median place inside one college. Even counts take the worse of the two
 * central places — an ordinal has no mean. Empty input abstains.
 * A college has no minimum ballot count.
 */
export function ordinalMedian(places: readonly number[]): number | null {
  if (places.length === 0) return null;
  if (places.some((place) => !Number.isInteger(place) || place < 1)) {
    throw new Error("places must be positive integers");
  }
  const sorted = [...places].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]!;
}

export function collegeSeat(_college: College, ballots: readonly number[]): number | null {
  return ordinalMedian(ballots);
}

export type CollegeBallot = {
  college: College;
  place: number | null;
};

/**
 * The wave's place is the median of the colleges that returned a seat.
 * Colleges have equal weight. An even count takes the worse central place.
 */
export function medianCollegePlace(ballots: readonly CollegeBallot[]): number | null {
  const seen = new Set<College>();
  for (const ballot of ballots) {
    if (seen.has(ballot.college)) throw new Error("one ballot per college");
    seen.add(ballot.college);
  }
  return ordinalMedian(ballots.flatMap((ballot) => (ballot.place == null ? [] : [ballot.place])));
}

export function resultantPlace(seats: readonly CollegeBallot[], drop: ReadonlySet<College>): number | null {
  return ordinalMedian(seats.flatMap((seat) => (seat.place == null || drop.has(seat.college) ? [] : [seat.place])));
}

export type RankedWave = {
  id: string;
  createdAt: number;
  seats: readonly CollegeBallot[];
};

/**
 * Strict order. On a tie only, drop Public, then Ranked, then Chamber, then Professionals.
 * If only Legends remain and they are still level, the wave submitted first ranks higher.
 */
export function compareRankedWaves(a: RankedWave, b: RankedWave): number {
  const drop = new Set<College>();
  const steps: readonly (College | null)[] = [null, ...TIE_DROP];
  for (const college of steps) {
    if (college) drop.add(college);
    const left = resultantPlace(a.seats, drop);
    const right = resultantPlace(b.seats, drop);
    if (left == null && right == null) continue;
    if (left == null) return 1;
    if (right == null) return -1;
    if (left !== right) return left - right;
  }
  if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
