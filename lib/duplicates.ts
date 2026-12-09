import { parseVideoUrl } from "@/lib/entry-rules";
import { DESK_RULES, type DeskRules } from "@/lib/desk-rules";
import { isNearDuplicate } from "@/lib/perceptual-hash";
import { matchWave, packDense, type DenseHashes, type PackedDense } from "@/lib/wave-match";

export type KnownWave = {
  contentSha256: string | null;
  /** SHA-256 of the remuxed public file. Kept after the private original is deleted. */
  publicSha256?: string | null;
  frameHashes: readonly string[];
  videoUrl: string;
  /** Picture kept after the wave itself was removed. The refusal does not say why. */
  withheld?: boolean;
};

/**
 * exact: same bytes. near: the same picture (a re-save, trim, crop, mirror). link: same link.
 * unsure: probably the same picture, not sure enough to refuse. The entry goes to the desk.
 */
export type DuplicateHit = { kind: "exact" | "near" | "link" | "withheld" | "unsure" };

/** The refusal for an exact copy or the same picture. It does not say which wave it matched. */
export const ALREADY_ENTERED_MESSAGE = { en: "This wave has already been entered.", pt: "Esta onda já foi inscrita." } as const;

export const DUPLICATE_MESSAGE: Record<"exact" | "near" | "link", string> = {
  exact: ALREADY_ENTERED_MESSAGE.en,
  near: ALREADY_ENTERED_MESSAGE.en,
  link: "This link is already entered in another modality.",
};

/** Desk note for an upload that probably repeats an entered wave. */
export const UNSURE_REPEAT_NOTE =
  "This looks like a wave that is already entered. The desk will compare the two pictures before it goes to judging.";
export const UNSURE_REPEAT_NOTE_PT =
  "Isto parece uma onda já inscrita. A mesa vai comparar as duas imagens antes de seguir para o julgamento.";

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
    dense?: PackedDense | null;
    videoUrl: string | null;
  },
  rules: DeskRules["duplicates"],
): "exact" | "near" | "link" | "unsure" | null {
  const incoming = listedHashes(input.contentSha256, input.publicSha256);
  if (incoming.length > 0) {
    for (const wave of waves) {
      const stored = listedHashes(wave.contentSha256, wave.publicSha256);
      if (incoming.some((hash) => stored.includes(hash))) return "exact";
    }
  }
  let unsure = false;
  if (input.dense) {
    for (const wave of waves) {
      const match = matchWave(wave.frameHashes, input.dense, rules);
      if (match?.kind === "same") return "near";
      if (match?.kind === "unsure") unsure = true;
    }
  }
  // The older twelve-hash check only runs when the upload could not be read frame by frame.
  if (!input.dense && input.frameHashes && input.frameHashes.length > 0) {
    for (const wave of waves) {
      if (isNearDuplicate(input.frameHashes, wave.frameHashes, rules)) return "near";
    }
  }
  if (input.videoUrl) {
    for (const wave of waves) {
      if (sameLink(input.videoUrl, wave.videoUrl)) return "link";
    }
  }
  return unsure ? "unsure" : null;
}

export function findDuplicate(input: {
  contentSha256: string | null;
  publicSha256?: string | null;
  frameHashes: readonly string[] | null;
  /** Every frame of the upload in both orientations (lib/video-frames.ts). Matched against each stored wave. */
  dense?: DenseHashes | null;
  videoUrl: string | null;
  known: readonly KnownWave[];
  /** Picture-match parameters (lib/desk-rules.ts). Defaults to the rules this server runs with. */
  rules?: DeskRules["duplicates"];
}): DuplicateHit | null {
  const rules = input.rules ?? DESK_RULES.duplicates;
  const packed = input.dense ? packDense(input.dense) : null;
  const live = hitAgainst(
    input.known.filter((wave) => !wave.withheld),
    { ...input, dense: packed },
    rules,
  );
  if (live) return { kind: live };
  const withheld = hitAgainst(
    input.known.filter((wave) => wave.withheld),
    { ...input, dense: packed },
    rules,
  );
  // A withheld wave's picture that only might match is not refused, and does not reveal anything.
  return withheld && withheld !== "unsure" ? { kind: "withheld" } : null;
}
