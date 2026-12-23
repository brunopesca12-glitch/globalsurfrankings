import { del, list, put } from "@vercel/blob";
import { abandonedUploadAgeMs } from "./cleanup";
import { ORIGINAL_BLOB_ACCESS } from "./blob-access";
import { blobReadWriteToken } from "./blob-token";

/** Kept videos. Abandoned intake stays under `waves/` and is swept after a day. */
export const PRIVATE_VIDEO_PREFIX = "entries/";

export type BlobDeleteResult = "deleted" | "missing" | "failed" | "skipped";

/** Thrown when a removal could not delete every Blob. The database row stays so a later run can retry. */
export class BlobDeleteError extends Error {
  readonly count: number;

  constructor(count: number) {
    super("blob delete failed");
    this.name = "BlobDeleteError";
    this.count = count;
  }
}

/** A stable log line. The query string is dropped so a signed URL is not written out. */
export function recordBlobDeleteFailure(target: string): void {
  const safe = target.split("?")[0] ?? "blob";
  console.error(`gsr-blob-delete-failed ${safe}`);
}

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

/**
 * Deletes every target. A missing object counts as done.
 * A failure is logged and thrown so the caller does not drop the database row.
 */
export async function deleteBlobTargets(targets: readonly string[]): Promise<void> {
  const failed: string[] = [];
  for (const target of targets) {
    const outcome = await deletePrivateBlob(target);
    if (outcome === "deleted" || outcome === "missing") continue;
    failed.push(target);
    recordBlobDeleteFailure(target);
  }
  if (failed.length > 0) throw new BlobDeleteError(failed.length);
}

export type ListedBlob = { pathname: string; uploadedAt: Date };

/**
 * `entries/` objects with no row, older than the abandoned-upload window.
 * Pure: it does not delete. Callers pass the list they already read.
 */
export function orphanedEntryBlobPaths(
  blobs: readonly ListedBlob[],
  referenced: ReadonlySet<string>,
  now: Date,
  maxAgeMs?: number,
): string[] {
  const paths: string[] = [];
  for (const blob of blobs) {
    const pathname = blob.pathname.replace(/^\/+/, "");
    if (!pathname.startsWith(PRIVATE_VIDEO_PREFIX)) continue;
    if (referenced.has(pathname)) continue;
    if (!abandonedUploadAgeMs(blob.uploadedAt, now, maxAgeMs)) continue;
    paths.push(pathname);
  }
  return paths;
}

/** Pathname of a stored reference (a bare pathname or a Blob URL), without a leading slash or query. */
export function blobReferencePath(ref: string | null | undefined): string | null {
  if (!ref) return null;
  let value = ref.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) {
    try {
      value = new URL(value).pathname;
    } catch {
      return null;
    }
  }
  value = (value.split("?")[0] ?? "").replace(/^\/+/, "");
  try {
    value = decodeURIComponent(value);
  } catch {
    // keep the raw pathname
  }
  return value || null;
}

/**
 * `waves/` intake older than the abandoned-upload window that nothing references.
 * Pure: it does not delete. A blob referenced by an EntryMedia or PrivateFootage row
 * (or an Entry URL) is never returned, so a wave in a ranking, ballot or season stays.
 */
export function abandonedWaveBlobPaths(
  blobs: readonly ListedBlob[],
  referenced: ReadonlySet<string>,
  now: Date,
  maxAgeMs?: number,
): string[] {
  const paths: string[] = [];
  for (const blob of blobs) {
    const pathname = blob.pathname.replace(/^\/+/, "");
    if (!pathname.startsWith("waves/")) continue;
    if (referenced.has(pathname)) continue;
    if (!abandonedUploadAgeMs(blob.uploadedAt, now, maxAgeMs)) continue;
    paths.push(pathname);
  }
  return paths;
}

export async function listBlobPages(prefix: string): Promise<ListedBlob[]> {
  const token = blobReadWriteToken();
  if (!token) return [];
  const found: ListedBlob[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix, token, cursor, limit: 1000 });
    for (const blob of page.blobs) found.push({ pathname: blob.pathname, uploadedAt: blob.uploadedAt });
    cursor = page.hasMore && page.cursor ? page.cursor : undefined;
  } while (cursor);
  return found;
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
    multipart: bytes.byteLength > 100 * 1024 * 1024,
  });
  return { pathname: stored.pathname, url: stored.url };
}

/** Stores a cleaned video from a stream, so a large remux is not held in memory. */
export async function storePrivateVideoStream(
  body: ReadableStream<Uint8Array> | NodeJS.ReadableStream,
  mime: string,
): Promise<{ pathname: string; url: string } | null> {
  const token = blobReadWriteToken();
  if (!token) return null;
  const stored = await put(`${PRIVATE_VIDEO_PREFIX}wave.mp4`, body as never, {
    access: ORIGINAL_BLOB_ACCESS,
    token,
    contentType: mime.startsWith("video/") ? mime : "video/mp4",
    addRandomSuffix: true,
    multipart: true,
  });
  return { pathname: stored.pathname, url: stored.url };
}

/** Stores a cleaned video from disk, so a large remux is not held twice in memory. */
export async function storePrivateVideoFile(
  filePath: string,
  mime: string,
): Promise<{ pathname: string; url: string } | null> {
  const token = blobReadWriteToken();
  if (!token) return null;
  const { createReadStream } = await import("node:fs");
  const stored = await put(`${PRIVATE_VIDEO_PREFIX}wave.mp4`, createReadStream(filePath), {
    access: ORIGINAL_BLOB_ACCESS,
    token,
    contentType: mime.startsWith("video/") ? mime : "video/mp4",
    addRandomSuffix: true,
    multipart: true,
  });
  return { pathname: stored.pathname, url: stored.url };
}
