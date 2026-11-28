/** Original uploads use a private Blob. The URL is not fetchable without the store token. */
export const ORIGINAL_BLOB_ACCESS = "private" as const;

/** A signed read, when one is minted, lasts five minutes. There is no public window. */
export const PRIVATE_BLOB_URL_TTL_MS = 5 * 60 * 1000;

export function privateOriginalUrlExpiry(now: number): number {
  return now + PRIVATE_BLOB_URL_TTL_MS;
}

export function isPrivateBlobUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && url.hostname.endsWith(".private.blob.vercel-storage.com");
  } catch {
    return false;
  }
}
