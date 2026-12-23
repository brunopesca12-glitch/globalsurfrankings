/**
 * Product cap, 2048 MB (Bruno 23/12/2026). A 60 s high-bitrate 4K clip is about 1.1–1.9 GB
 * at 150–250 Mbps. The browser uploads straight to private Blob storage with a token that
 * uses this size, so the file does not pass through the function body.
 *
 * Platform limits that stop a higher cap:
 * - Vercel Blob accepts a file up to 5 TB with multipart upload. That is not the limit.
 * - A Vercel Function has 2 GB of memory by default (4 GB on Pro Performance) and 500 MB of /tmp.
 *   Files above TMP_SAFE_BYTES are checked from the first bytes, then hashed, sampled, stripped,
 *   and enveloped from a signed Blob URL. The original is not written to /tmp and is not held whole in memory.
 * - 2048 MB is the product cap: above that, a 60 s clip is past typical high-bitrate 4K, and
 *   the 300 s function budget for decode, hash, and envelope is the remaining constraint.
 */
export const MAX_UPLOAD_MB = 2048;
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

/**
 * Stay under the 500 MB Vercel /tmp budget, with room for ffmpeg output and envelope layers.
 * A larger original is read from a signed URL instead of being written to disk.
 */
export const TMP_SAFE_BYTES = 400 * 1024 * 1024;

/**
 * Local fallback when Blob is not configured. The file is posted to the app,
 * and that body is smaller than the product cap. The page must show this size.
 */
export const LOCAL_INTAKE_BYTES = 10 * 1024 * 1024;

/** @deprecated Use MAX_UPLOAD_BYTES. Kept so older imports still name the product cap. */
export const ORIGINAL_UPLOAD_MAX_BYTES = MAX_UPLOAD_BYTES;

/** Server-action intake when the file is posted through the page. */
export const SERVER_INTAKE_MAX_BYTES = LOCAL_INTAKE_BYTES;

export function uploadCeiling(blobConfigured: boolean): number {
  return blobConfigured ? MAX_UPLOAD_BYTES : LOCAL_INTAKE_BYTES;
}

export function uploadLimitLabel(bytes: number): string {
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1 && Number.isInteger(gb)) return `${gb} GB`;
  const mb = bytes / (1024 * 1024);
  if (Number.isInteger(mb)) return `${mb} MB`;
  return `${Math.round(mb)} MB`;
}

export function uploadTooLargeMessage(bytes: number, locale: "en" | "pt" = "en"): string {
  const label = uploadLimitLabel(bytes);
  if (locale === "pt") return `Esse vídeo é grande demais. Mantenha abaixo de ${label}.`;
  return `That video is too large. Keep it under ${label}.`;
}

export function fitsInFunctionTmp(bytes: number): boolean {
  return Number.isFinite(bytes) && bytes > 0 && bytes <= TMP_SAFE_BYTES;
}
