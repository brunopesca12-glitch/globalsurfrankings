import { parseVideoUrl } from "@/lib/entry-rules";
import { isNearDuplicate } from "@/lib/perceptual-hash";

export type KnownWave = {
  contentSha256: string | null;
  /** SHA-256 of the remuxed public file. Kept after the private original is deleted. */
  publicSha256?: string | null;
  frameHashes: readonly string[];
  videoUrl: string;
};

export type DuplicateHit = { kind: "exact" | "near" | "link" };

export const DUPLICATE_MESSAGE: Record<DuplicateHit["kind"], string> = {
  exact: "This wave is already entered in another modality.",
  near: "This looks like a wave already entered in another modality — the same clip saved again, trimmed, or cropped.",
  link: "This link is already entered in another modality.",
};

function sameLink(left: string, right: string): boolean {
  const a = parseVideoUrl(left);
  const b = parseVideoUrl(right);
  if (!a || !b) return false;
  return a === b;
}

function listedHashes(contentSha256: string | null | undefined, publicSha256: string | null | undefined): string[] {
  const hashes: string[] = [];
  if (contentSha256) hashes.push(contentSha256);
  if (publicSha256 && publicSha256 !== contentSha256) hashes.push(publicSha256);
  return hashes;
}

export function findDuplicate(input: {
  contentSha256: string | null;
  publicSha256?: string | null;
  frameHashes: readonly string[] | null;
  videoUrl: string | null;
  known: readonly KnownWave[];
}): DuplicateHit | null {
  const incoming = listedHashes(input.contentSha256, input.publicSha256);
  if (incoming.length > 0) {
    for (const wave of input.known) {
      const stored = listedHashes(wave.contentSha256, wave.publicSha256);
      if (incoming.some((hash) => stored.includes(hash))) return { kind: "exact" };
    }
  }
  if (input.frameHashes && input.frameHashes.length > 0) {
    for (const wave of input.known) {
      if (isNearDuplicate(input.frameHashes, wave.frameHashes)) return { kind: "near" };
    }
  }
  if (input.videoUrl) {
    for (const wave of input.known) {
      if (sameLink(input.videoUrl, wave.videoUrl)) return { kind: "link" };
    }
  }
  return null;
}
