/**
 * Original camera files go from the browser straight to the private store, in parts.
 * The server then reads the bytes to strip container location tags and to check originality.
 * A file near this cap needs more function memory and time than a short request has,
 * and it cannot be stored as a database bytea. The private object is still deleted after
 * the check, or after 24 hours if the upload is abandoned.
 */
export const ORIGINAL_UPLOAD_MAX_BYTES = 2 * 1024 * 1024 * 1024;

/**
 * One limit for the page and the server. A larger file is refused with a message
 * before the request is dropped. The server-action body limit stays higher so this
 * check can answer.
 */
export const UPLOAD_MAX_BYTES = 10 * 1024 * 1024;

/** Fallback when the file is posted through the page instead of the private store. */
export const SERVER_INTAKE_MAX_BYTES = UPLOAD_MAX_BYTES;

export function uploadLimitLabel(bytes: number): string {
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1 && Number.isInteger(gb)) return `${gb} GB`;
  const mb = bytes / (1024 * 1024);
  if (Number.isInteger(mb)) return `${mb} MB`;
  return `${Math.round(mb)} MB`;
}

export function uploadTooLargeMessage(bytes: number): string {
  return `That video is too large. Keep it under ${uploadLimitLabel(bytes)}.`;
}
