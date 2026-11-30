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
