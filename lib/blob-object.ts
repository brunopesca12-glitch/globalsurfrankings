import { del, put } from "@vercel/blob";
import { ORIGINAL_BLOB_ACCESS } from "./blob-access";
import { blobReadWriteToken } from "./blob-token";

/** Kept videos. Abandoned intake stays under `waves/` and is swept after a day. */
export const PRIVATE_VIDEO_PREFIX = "entries/";

export type BlobDeleteResult = "deleted" | "missing" | "failed" | "skipped";

export function blobObjectMissing(error: unknown): boolean {
  if (error instanceof Error && error.name === "BlobNotFoundError") return true;
  const message = error instanceof Error ? error.message : String(error);
  return /not found|does not exist|404/i.test(message);
}

/**
 * Deletes a private Blob object by pathname or URL.
 * A missing object is success, so a retry after a partial delete can finish.
 */
export async function deletePrivateBlob(target: string | null | undefined): Promise<BlobDeleteResult> {
  if (!target) return "skipped";
  const token = blobReadWriteToken();
  if (!token) return "skipped";
  try {
    await del(target, { token });
    return "deleted";
  } catch (error) {
    if (blobObjectMissing(error)) return "missing";
    return "failed";
  }
}

/** A view of `bytes`. `Buffer.from(arrayBuffer, offset, length)` does not copy. */
function sharedBuffer(bytes: Uint8Array): Buffer {
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/** Stores a cleaned video in the private Blob store. Returns null when Blob is not configured. */
export async function storePrivateVideo(
  bytes: Uint8Array,
  mime: string,
): Promise<{ pathname: string; url: string } | null> {
  const token = blobReadWriteToken();
  if (!token) return null;
  const stored = await put(`${PRIVATE_VIDEO_PREFIX}wave.mp4`, sharedBuffer(bytes), {
    access: ORIGINAL_BLOB_ACCESS,
    token,
    contentType: mime.startsWith("video/") ? mime : "video/mp4",
    addRandomSuffix: true,
  });
  return { pathname: stored.pathname, url: stored.url };
}
