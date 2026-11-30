export const OUTBOX_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const ABANDONED_UPLOAD_MS = 24 * 60 * 60 * 1000;

export function abandonedUploadAgeMs(uploadedAt: Date, now: Date, maxAge = ABANDONED_UPLOAD_MS): boolean {
  return now.getTime() - uploadedAt.getTime() >= maxAge;
}
