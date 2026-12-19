import { get } from "@vercel/blob";
import { ORIGINAL_BLOB_ACCESS } from "@/lib/blob-access";
import { blobReadWriteToken } from "@/lib/blob-token";
import { prisma } from "@/lib/db";
import { sampleFrames } from "@/lib/video-frames";
import { sha256Hex } from "@/lib/video-bytes";
import { hashesComplete } from "@/lib/wave-fingerprint";

async function blobBytes(pathname: string): Promise<Uint8Array | null> {
  try {
    const result = await get(pathname, { access: ORIGINAL_BLOB_ACCESS, token: blobReadWriteToken() });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    const reader = result.stream.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      chunks.push(value);
      total += value.byteLength;
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      out.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return out.byteLength > 0 ? out : null;
  } catch {
    return null;
  }
}

async function bytesForEntry(entryId: string): Promise<Uint8Array | null> {
  const footage = await prisma.privateFootage.findUnique({
    where: { entryId },
    select: { bytes: true, blobPath: true },
  });
  if (footage?.bytes && footage.bytes.byteLength > 0) return new Uint8Array(footage.bytes);
  if (footage?.blobPath) {
    const fetched = await blobBytes(footage.blobPath);
    if (fetched) return fetched;
  }
  const media = await prisma.entryMedia.findUnique({
    where: { entryId },
    select: { bytes: true, blobPath: true },
  });
  if (media?.bytes && media.bytes.byteLength > 0) return new Uint8Array(media.bytes);
  if (media?.blobPath) {
    const fetched = await blobBytes(media.blobPath);
    if (fetched) return fetched;
  }
  return null;
}

/** Recompute missing fingerprints from the stored file. Never invents hashes. */
export async function recomputeEntryHashes(entryId: string): Promise<{ ok: boolean; reason?: string }> {
  const entry = await prisma.entry.findUnique({
    where: { id: entryId },
    select: { contentSha256: true, frameHashes: true },
  });
  if (!entry) return { ok: false, reason: "missing" };
  if (entry.contentSha256 && hashesComplete(entry.frameHashes)) return { ok: true };
  const bytes = await bytesForEntry(entryId);
  if (!bytes) return { ok: false, reason: "video-deleted" };
  try {
    const sampled = await sampleFrames(bytes);
    if (!hashesComplete(sampled.hashes)) return { ok: false, reason: "no-frames" };
    await prisma.entry.update({
      where: { id: entryId },
      data: {
        contentSha256: entry.contentSha256 ?? sha256Hex(bytes),
        frameHashes: sampled.hashes,
      },
    });
    return { ok: true };
  } catch {
    return { ok: false, reason: "ffmpeg" };
  }
}
