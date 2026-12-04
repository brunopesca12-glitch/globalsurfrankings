/**
 * Read-write token for Vercel Blob.
 * STAGING_BLOB_READ_WRITE_TOKEN exists only in Preview (the staging store,
 * store_bB64tJnuIHFj0UBw). When it is set it wins, so a preview never writes to
 * the production store. Production has no STAGING_* variable and keeps
 * BLOB_READ_WRITE_TOKEN. Empty or blank values count as missing.
 */
export function blobReadWriteToken(env: Record<string, string | undefined> = process.env): string | undefined {
  const staging = env.STAGING_BLOB_READ_WRITE_TOKEN?.trim();
  if (staging) return staging;
  const main = env.BLOB_READ_WRITE_TOKEN?.trim();
  return main || undefined;
}
