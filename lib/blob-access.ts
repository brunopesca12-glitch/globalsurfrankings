/** Original uploads use a private Blob. The URL is not fetchable without the store token. */
export const ORIGINAL_BLOB_ACCESS = "private" as const;

/** A signed read, when one is minted, lasts five minutes. There is no public window. */
export const PRIVATE_BLOB_URL_TTL_MS = 5 * 60 * 1000;

/** Signed reads are never valid for longer than an hour. */
export const SIGNED_BLOB_URL_MAX_MS = 60 * 60 * 1000;

/** Processing a large original can outlast the five-minute playback signature. Still capped at one hour. */
export const PROCESSING_BLOB_URL_TTL_MS = 30 * 60 * 1000;

export function privateOriginalUrlExpiry(now: number): number {
  const ttl = Math.min(PRIVATE_BLOB_URL_TTL_MS, SIGNED_BLOB_URL_MAX_MS);
  return now + ttl;
}

export function processingBlobUrlExpiry(now: number): number {
  const ttl = Math.min(PROCESSING_BLOB_URL_TTL_MS, SIGNED_BLOB_URL_MAX_MS);
  return now + ttl;
}

export function isPrivateBlobUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && url.hostname.endsWith(".private.blob.vercel-storage.com");
  } catch {
    return false;
  }
}
