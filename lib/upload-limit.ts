/**
 * Product cap. A 1080p clip of about 30–60 seconds fits. The browser uploads
 * straight to private Blob storage with a token that uses this size, so the
 * file does not pass through the function body.
 */
export const MAX_UPLOAD_MB = 64;
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

/** Product cap from GSR_MAX_UPLOAD_MB. Missing or invalid values stay at 64. */
export function maxUploadMb(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.GSR_MAX_UPLOAD_MB?.trim();
  if (!raw) return MAX_UPLOAD_MB;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) return MAX_UPLOAD_MB;
  return value;
}

export function maxUploadBytes(env: NodeJS.ProcessEnv = process.env): number {
  return maxUploadMb(env) * 1024 * 1024;
}

export const UPLOAD_EXTENSION = /\.(mp4|webm|mov|m4v|ogg)$/i;

export const UPLOAD_CONTENT_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/ogg",
  "application/octet-stream",
] as const;

export function uploadPathAllowed(pathname: string): boolean {
  return UPLOAD_EXTENSION.test(pathname);
}

/**
 * Local fallback when Blob is not configured. The file is posted to the app,
 * and that body is smaller than the product cap. The page must show this size.
 */
export const LOCAL_INTAKE_BYTES = 10 * 1024 * 1024;

/** @deprecated Use MAX_UPLOAD_BYTES. Kept so older imports still name the product cap. */
export const ORIGINAL_UPLOAD_MAX_BYTES = MAX_UPLOAD_BYTES;

/** Server-action intake when the file is posted through the page. */
export const SERVER_INTAKE_MAX_BYTES = LOCAL_INTAKE_BYTES;

export function uploadCeiling(blobConfigured: boolean, env: NodeJS.ProcessEnv = process.env): number {
  return blobConfigured ? maxUploadBytes(env) : LOCAL_INTAKE_BYTES;
}

export function uploadLimitLabel(bytes: number): string {
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1 && Number.isInteger(gb)) return `${gb} GB`;
  const mb = bytes / (1024 * 1024);
  if (Number.isInteger(mb)) return `${mb} MB`;
  return `${Math.round(mb)} MB`;
}

export function fileTypeLimit(bytes: number, locale: "en" | "pt" = "en"): string {
  const label = uploadLimitLabel(bytes);
  if (locale === "pt") return `Use um arquivo MP4, WebM ou MOV, de até ${label}.`;
  return `Use an MP4, WebM, or MOV file, up to ${label}.`;
}

export function uploadTooLargeMessage(bytes: number, locale: "en" | "pt" = "en"): string {
  const label = uploadLimitLabel(bytes);
  if (locale === "pt") return `Esse vídeo é grande demais. Mantenha abaixo de ${label}.`;
  return `That video is too large. Keep it under ${label}.`;
}
