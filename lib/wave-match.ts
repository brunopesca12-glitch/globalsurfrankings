import { DESK_RULES, type DeskRules } from "@/lib/desk-rules";
import { HASH_BITS, informativeHash } from "@/lib/perceptual-hash";

/**
 * Picture match between an upload and a wave that is already entered.
 *
 * The upload is hashed on every frame, in both orientations, whole and center-cropped
 * (`DenseHashes`). A stored wave keeps 24 hashes: 12 frames spread over the clip, whole, then
 * the same 12 center-cropped. Legacy rows keep 12 hashes (6 full + 6 center) and stay comparable.
 * Each stored hash looks for its closest frame anywhere in the upload, so a trim, a re-encode,
 * a resize, a mirror, or a crop that keeps the center all meet the same stored frames. Frame
 * order is not used.
 *
 * Nothing here is stored. No schema change.
 */
export type DenseHashes = {
  full: readonly string[];
  center: readonly string[];
  fullFlipped: readonly string[];
  centerFlipped: readonly string[];
  /** Windows of the upload's frame (video-frames DENSE_ZOOMS), for crops other than the stored 70% center. */
  zooms?: readonly (readonly string[])[];
  zoomsFlipped?: readonly (readonly string[])[];
};

/*
 * The match distances are desk anti-fraud rules: their values come from the private rules
 * (lib/desk-rules.ts, GSR_DESK_RULES). The matching below is open.
 */
type MatchRules = Pick<
  DeskRules["duplicates"],
  "matchStrongDistance" | "matchStrongFrames" | "matchWeakDistance" | "matchWeakFrames"
>;

/** A stored frame is "found" in the upload at or under this many differing bits (of 64). */
export const MATCH_STRONG_DISTANCE = DESK_RULES.duplicates.matchStrongDistance;
/** This many stored frames found at the strong distance: the same wave. Refused at upload. */
export const MATCH_STRONG_FRAMES = DESK_RULES.duplicates.matchStrongFrames;
/** Looser pair for "probably the same wave": goes to the desk, not refused. */
export const MATCH_WEAK_DISTANCE = DESK_RULES.duplicates.matchWeakDistance;
export const MATCH_WEAK_FRAMES = DESK_RULES.duplicates.matchWeakFrames;

export type WaveMatch = { kind: "same" | "unsure"; flipped: boolean; strong: number; weak: number };

type Packed = { hi: Uint32Array; lo: Uint32Array };

function pack(hashes: readonly string[]): Packed {
  const hi = new Uint32Array(hashes.length);
  const lo = new Uint32Array(hashes.length);
  hashes.forEach((hash, index) => {
    hi[index] = Number.parseInt(hash.slice(0, 8), 16) >>> 0;
    lo[index] = Number.parseInt(hash.slice(8, 16), 16) >>> 0;
  });
  return { hi, lo };
}

function popcount(value: number): number {
  let v = value - ((value >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

/** Smallest Hamming distance from one stored hash to any hash in `pool`. */
function closest(hash: string, pool: Packed): number {
  const hi = Number.parseInt(hash.slice(0, 8), 16) >>> 0;
  const lo = Number.parseInt(hash.slice(8, 16), 16) >>> 0;
  let best = HASH_BITS;
  for (let i = 0; i < pool.hi.length; i += 1) {
    const distance = popcount((hi ^ pool.hi[i]!) >>> 0) + popcount((lo ^ pool.lo[i]!) >>> 0);
    if (distance < best) {
      best = distance;
      if (best === 0) break;
    }
  }
  return best;
}

export type PackedDense = {
  full: Packed;
  center: Packed;
  fullFlipped: Packed;
  centerFlipped: Packed;
  zooms: Packed[];
  zoomsFlipped: Packed[];
};

export function packDense(dense: DenseHashes): PackedDense {
  return {
    full: pack(dense.full),
    center: pack(dense.center),
    fullFlipped: pack(dense.fullFlipped),
    centerFlipped: pack(dense.centerFlipped),
    zooms: (dense.zooms ?? []).map(pack),
    zoomsFlipped: (dense.zoomsFlipped ?? []).map(pack),
  };
}

type Pools = { full: Packed; center: Packed; zooms: Packed[] };

function countFound(stored: readonly string[], pools: Pools, distance: number[]): void {
  // 24 hashes: 12 whole then 12 center crops. Legacy 12 hashes: 6 whole then 6 crops. Any other length is compared with both.
  const layered24 = stored.length === 24;
  const layered12 = stored.length === 12;
  const split = layered24 ? 12 : layered12 ? 6 : 0;
  stored.forEach((hash, index) => {
    if (!informativeHash(hash)) return;
    const layered = layered24 || layered12;
    const whole = !layered || index < split;
    const crop = !layered || index >= split;
    let best = HASH_BITS;
    if (whole) best = Math.min(best, closest(hash, pools.full));
    if (crop) {
      best = Math.min(best, closest(hash, pools.center));
      // The stored center crop, found as a window of a cropped upload.
      best = Math.min(best, closest(hash, pools.full));
      for (const zoom of pools.zooms) best = Math.min(best, closest(hash, zoom));
    }
    distance.push(best);
  });
}

/** Does this upload show a wave whose stored frame hashes are `stored`? */
export function matchWave(
  stored: readonly string[],
  dense: PackedDense,
  rules: MatchRules = DESK_RULES.duplicates,
): WaveMatch | null {
  if (stored.filter(informativeHash).length < rules.matchStrongFrames) return null;
  let result: WaveMatch | null = null;
  for (const flipped of [false, true]) {
    const distances: number[] = [];
    countFound(
      stored,
      flipped
        ? { full: dense.fullFlipped, center: dense.centerFlipped, zooms: dense.zoomsFlipped }
        : { full: dense.full, center: dense.center, zooms: dense.zooms },
      distances,
    );
    const strong = distances.filter((d) => d <= rules.matchStrongDistance).length;
    const weak = distances.filter((d) => d <= rules.matchWeakDistance).length;
    const kind = strong >= rules.matchStrongFrames ? "same" : weak >= rules.matchWeakFrames ? "unsure" : null;
    if (!kind) continue;
    if (!result || (kind === "same" && result.kind !== "same") || (kind === result.kind && strong > result.strong)) {
      result = { kind, flipped, strong, weak };
    }
  }
  return result;
}
