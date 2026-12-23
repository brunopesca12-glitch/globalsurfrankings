import { get } from "@vercel/blob";
import { ORIGINAL_BLOB_ACCESS } from "@/lib/blob-access";
import { blobReadWriteToken } from "@/lib/blob-token";
import { prisma } from "@/lib/db";
import { judgeModality, type WaveObservation } from "@/lib/modality";
import { sampleFrames } from "@/lib/video-frames";
import { waveVisionFromEnv } from "@/lib/vision";

export const NO_TUBE_HOLD_NOTE =
  "No tube shows in this clip, so it may not fit this modality. It is in, and the desk will review it.";

export type PoolTubeRecheck = "held" | "kept" | "skipped" | "unavailable";

/** A Pool Tube cover is allowed only while the wave is still an approved Pool Tube fit. */
export function poolTubeCoverAllowed(entry: {
  themeSlug: string;
  reviewStatus?: string | null;
  modalityCheck?: string | null;
  modalityNote?: string | null;
}): boolean {
  if (entry.themeSlug !== "pool-tube") return true;
  if (entry.modalityCheck && entry.modalityCheck !== "FIT") return false;
  if (entry.modalityNote && /no tube/i.test(entry.modalityNote)) return false;
  return true;
}

export function readingShowsNoTube(themeSlug: string, observation: WaveObservation): boolean {
  if (themeSlug !== "pool-tube") return false;
  return observation.tube === "no" || judgeModality(themeSlug, observation).outcome !== "fit";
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

/**
 * Fresh reading of a stored Pool Tube wave that is still marked FIT.
 * A no-tube reading holds the wave for human review. The ranking modality is not changed (Art. 9).
 */
export async function recheckStoredPoolTube(entryId: string): Promise<PoolTubeRecheck> {
  const entry = await prisma.entry.findUnique({
    where: { id: entryId },
    select: {
      id: true,
      reviewStatus: true,
      modalityCheck: true,
      modalityNote: true,
      theme: { select: { slug: true } },
      media: { select: { blobPath: true, bytes: true } },
    },
  });
  if (!entry || entry.theme.slug !== "pool-tube") return "skipped";
  if (entry.modalityCheck !== "FIT" || entry.reviewStatus !== "CLEAR") return "skipped";

  const vision = waveVisionFromEnv(process.env);
  if (!vision) return "unavailable";
  const source = await readOriginal(entry.media);
  if (!source) return "unavailable";

  let observation: WaveObservation | null = null;
  try {
    const sampled = await sampleFrames(source);
    observation = await vision.classify(sampled.jpegs.map((bytes) => ({ mimeType: "image/jpeg" as const, bytes })));
  } catch {
    return "unavailable";
  }
  if (!observation) return "unavailable";
  if (!readingShowsNoTube(entry.theme.slug, observation)) return "kept";

  const decision = judgeModality(entry.theme.slug, observation);
  const note = decision.outcome === "fit" ? NO_TUBE_HOLD_NOTE : decision.note || NO_TUBE_HOLD_NOTE;
  await prisma.entry.update({
    where: { id: entry.id },
    data: {
      reviewStatus: "PENDING_REVIEW",
      modalityCheck: "UNCERTAIN",
      modalityNote: note,
    },
  });
  return "held";
}
