import { get, put } from "@vercel/blob";
import { ORIGINAL_BLOB_ACCESS } from "@/lib/blob-access";
import { blobReadWriteToken } from "@/lib/blob-token";
import { prisma } from "@/lib/db";
import type { WaveObservation, WaveStance } from "@/lib/modality";
import { sampleFrames, sampleFramesFromInput } from "@/lib/video-frames";
import { fitsInFunctionTmp } from "@/lib/upload-limit";
import { privateBlobSize, signPrivateBlobPath } from "@/lib/private-blob";
import { waveVisionFromEnv } from "@/lib/vision";

/** Stored on the enveloped path so playback can reuse a reading without calling vision again. */
export const COVER_MARK_PREFIX = "-cv-";

export type CoverTube = "yes" | "no" | "unknown";

export type StoredCoverReading = {
  tube: CoverTube;
  stance: WaveStance;
};

const COVER_SLUGS = ["pool-tube", "pool-frontside-lines", "pool-backside-lines"] as const;

/** A finished cover decision is only a clear tube yes, or a clear tube no with frontside or backside. */
export function coverDecisionIsClear(reading: StoredCoverReading | null): boolean {
  if (!reading) return false;
  if (reading.tube === "yes") return true;
  return reading.tube === "no" && (reading.stance === "frontside" || reading.stance === "backside");
}

/** The cover follows the stored modality. A reading does not rename it. */
export function coverSlugFromReading(themeSlug: string, reading: StoredCoverReading | null): string {
  void reading;
  return themeSlug;
}

export function coverMarkFor(themeSlug: string, reading: StoredCoverReading | null): string {
  void reading;
  if (themeSlug !== "pool-tube") return "";
  return `${COVER_MARK_PREFIX}${themeSlug}`;
}

export function storedCoverFromPath(path: string | null | undefined): string | null {
  if (typeof path !== "string") return null;
  const match = /-cv-(pool-tube|pool-frontside-lines|pool-backside-lines)(?:-|\.|$)/.exec(path);
  return match?.[1] ?? null;
}

export function readingFromStoredCover(themeSlug: string, stored: string | null): StoredCoverReading | null {
  if (themeSlug !== "pool-tube" || !stored) return null;
  if (stored === "pool-tube") return { tube: "yes", stance: "unknown" };
  if (stored === "pool-frontside-lines") return { tube: "no", stance: "frontside" };
  if (stored === "pool-backside-lines") return { tube: "no", stance: "backside" };
  return null;
}

export function envelopeHasStoredCover(path: string | null | undefined, themeSlug: string): boolean {
  if (themeSlug !== "pool-tube") return true;
  return storedCoverFromPath(path) !== null;
}

function readingPath(entryId: string): string {
  const safe = entryId.replace(/[^A-Za-z0-9_-]/g, "") || "wave";
  return `envelope-cover/${safe}.json`;
}

async function readOriginal(media: { blobPath: string | null; bytes: Uint8Array | null } | null): Promise<Uint8Array | null> {
  if (!media) return null;
  if (media.blobPath) {
    const token = blobReadWriteToken();
    if (!token) return null;
    const result = await get(media.blobPath, { access: ORIGINAL_BLOB_ACCESS, token });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    const buffer = Buffer.from(await new Response(result.stream).arrayBuffer());
    return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  }
  return media.bytes && media.bytes.byteLength > 0 ? media.bytes : null;
}

async function readStoredReading(entryId: string): Promise<StoredCoverReading | null> {
  const token = blobReadWriteToken();
  if (!token) return null;
  try {
    const result = await get(readingPath(entryId), { access: ORIGINAL_BLOB_ACCESS, token });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    const parsed = JSON.parse(await new Response(result.stream).text()) as Partial<StoredCoverReading>;
    if (parsed.tube !== "yes" && parsed.tube !== "no") return null;
    const stance = parsed.stance === "frontside" || parsed.stance === "backside" ? parsed.stance : "unknown";
    const reading = { tube: parsed.tube, stance } as StoredCoverReading;
    return coverDecisionIsClear(reading) ? reading : null;
  } catch {
    return null;
  }
}

async function writeStoredReading(entryId: string, reading: StoredCoverReading): Promise<void> {
  const token = blobReadWriteToken();
  if (!token) return;
  await put(readingPath(entryId), JSON.stringify(reading), {
    access: ORIGINAL_BLOB_ACCESS,
    token,
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  }).catch(() => undefined);
}

function readingFromObservation(observation: WaveObservation): StoredCoverReading {
  const tube = observation.tube === "yes" || observation.tube === "no" ? observation.tube : "unknown";
  const stance = observation.stance === "frontside" || observation.stance === "backside" ? observation.stance : "unknown";
  return { tube, stance };
}

/**
 * Cover reading for a stored Pool Tube wave.
 * A stored reading is reused. Vision runs only when no stored reading answers the cover.
 * This never changes themeId, reviewStatus, or modalityCheck.
 */
export async function coverReadingForEntry(entryId: string, envelopedPath?: string | null): Promise<StoredCoverReading | null> {
  const entry = await prisma.entry.findUnique({
    where: { id: entryId },
    select: {
      theme: { select: { slug: true } },
      media: { select: { blobPath: true, bytes: true, envelopedPath: true } },
    },
  });
  if (!entry || entry.theme.slug !== "pool-tube") return null;

  const fromPath = readingFromStoredCover(entry.theme.slug, storedCoverFromPath(envelopedPath ?? entry.media?.envelopedPath));
  if (coverDecisionIsClear(fromPath)) return fromPath;

  const stored = await readStoredReading(entryId);
  if (coverDecisionIsClear(stored)) return stored;

  const vision = waveVisionFromEnv(process.env);
  if (!vision) return null;
  const blobPath = entry.media?.blobPath ?? null;
  const size = blobPath ? await privateBlobSize(blobPath) : null;
  const signed = blobPath && size != null && !fitsInFunctionTmp(size) ? await signPrivateBlobPath(blobPath) : null;
  const source = signed ? null : await readOriginal(entry.media);
  if (!signed && !source) return null;

  try {
    const sampled = signed ? await sampleFramesFromInput({ kind: "url", url: signed }) : await sampleFrames(source!);
    const observation = await vision.classify(sampled.jpegs.map((bytes) => ({ mimeType: "image/jpeg" as const, bytes })));
    if (!observation) return null;
    const reading = readingFromObservation(observation);
    if (!coverDecisionIsClear(reading)) return reading;
    await writeStoredReading(entryId, reading);
    return reading;
  } catch {
    return null;
  }
}

export function coverSlugForEntry(themeSlug: string, reading: StoredCoverReading | null): string {
  return coverSlugFromReading(themeSlug, reading);
}

export { COVER_SLUGS };
