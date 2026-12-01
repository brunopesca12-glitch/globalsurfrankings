import { parseVideoUrl } from "@/lib/entry-rules";
import { isNearDuplicate } from "@/lib/perceptual-hash";

export type KnownWave = {
  contentSha256: string | null;
  /** SHA-256 of the remuxed public file. Kept after the private original is deleted. */
  publicSha256?: string | null;
  frameHashes: readonly string[];
  videoUrl: string;
  /** Picture kept after the wave itself was removed. The refusal does not say why. */
  withheld?: boolean;
};

export type DuplicateHit = { kind: "exact" | "near" | "link" | "withheld" };

export const DUPLICATE_MESSAGE: Record<Exclude<DuplicateHit["kind"], "withheld">, string> = {
  exact: "This wave is already entered in another modality.",
  near: "This looks like a wave already entered in another modality — the same clip saved again, trimmed, or cropped.",
  link: "This link is already entered in another modality.",
};

/** A removed wave's picture. It does not say why, and it does not say the wave was entered. */
export const WITHHELD_FOOTAGE_MESSAGE = {
  en: "This footage can't be entered.",
  pt: "Estas imagens não podem ser inscritas.",
} as const;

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

function hitAgainst(
  waves: readonly KnownWave[],
  input: {
    contentSha256: string | null;
    publicSha256?: string | null;
    frameHashes: readonly string[] | null;
    videoUrl: string | null;
  },
): Exclude<DuplicateHit["kind"], "withheld"> | null {
  const incoming = listedHashes(input.contentSha256, input.publicSha256);
  if (incoming.length > 0) {
    for (const wave of waves) {
      const stored = listedHashes(wave.contentSha256, wave.publicSha256);
      if (incoming.some((hash) => stored.includes(hash))) return "exact";
    }
  }
  if (input.frameHashes && input.frameHashes.length > 0) {
    for (const wave of waves) {
      if (isNearDuplicate(input.frameHashes, wave.frameHashes)) return "near";
    }
  }
  if (input.videoUrl) {
    for (const wave of waves) {
      if (sameLink(input.videoUrl, wave.videoUrl)) return "link";
    }
  }
  return null;
}

export function findDuplicate(input: {
  contentSha256: string | null;
  publicSha256?: string | null;
  frameHashes: readonly string[] | null;
  videoUrl: string | null;
  known: readonly KnownWave[];
}): DuplicateHit | null {
  const live = hitAgainst(
    input.known.filter((wave) => !wave.withheld),
    input,
  );
  if (live) return { kind: live };
  const withheld = hitAgainst(
    input.known.filter((wave) => wave.withheld),
    input,
  );
  return withheld ? { kind: "withheld" } : null;
}
