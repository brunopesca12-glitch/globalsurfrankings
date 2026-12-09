/**
 * Product cap, 512 MB (Bruno 09/12 10:28). Bruno's own clips of about 117 MB fit. The browser uploads
 * straight to private Blob storage with a token that uses this size, so the
 * file does not pass through the function body.
 */
export const MAX_UPLOAD_MB = 512;
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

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
