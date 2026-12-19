import { createHash } from "node:crypto";

/** Stored hashes: 12 full frames then 12 center crops. Legacy rows keep 6+6. */
export const STORED_FRAME_SAMPLES = 12;
export const STORED_HASH_COUNT = STORED_FRAME_SAMPLES * 2;
export const LEGACY_HASH_COUNT = 12;

/** Deterministic unique fingerprint for seed and fixture rows that have no camera file. */
export function fixtureFingerprint(key: string): { contentSha256: string; frameHashes: string[] } {
  const contentSha256 = createHash("sha256").update(`gsr-fixture:${key}`).digest("hex");
  const frameHashes = Array.from({ length: STORED_HASH_COUNT }, (_, index) =>
    createHash("sha256").update(`gsr-fixture-frame:${key}:${index}`).digest("hex").slice(0, 16),
  );
  return { contentSha256, frameHashes };
}

export function hashesComplete(frameHashes: readonly string[] | null | undefined): boolean {
  return Array.isArray(frameHashes) && frameHashes.length > 0;
}
