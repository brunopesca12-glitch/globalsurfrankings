/**
 * Whether two entries are the same video, by what the database already holds.
 * Used by the judge queue so a ballot never pairs an entry against itself or
 * against another entry that plays the same footage. The picture itself is
 * matched at upload (lib/duplicates.ts); this is the last server guard for rows
 * that reached the database some other way (an import, a repair, an old upload).
 */
export type VideoIdentity = {
  id: string;
  /** Private Blob pathname of the served file (EntryMedia.blobPath). */
  blobPath?: string | null;
  contentSha256?: string | null;
  publicSha256?: string | null;
};

export function videoKeys(entry: Pick<VideoIdentity, "blobPath" | "contentSha256" | "publicSha256">): string[] {
  const keys: string[] = [];
  if (entry.blobPath) keys.push(`blob:${entry.blobPath}`);
  if (entry.contentSha256) keys.push(`sha:${entry.contentSha256}`);
  if (entry.publicSha256) keys.push(`sha:${entry.publicSha256}`);
  return keys;
}

/** The same entry, the same served file, or the same content hash. */
export function sharesVideo(left: VideoIdentity, right: VideoIdentity): boolean {
  if (left.id === right.id) return true;
  const keys = new Set(videoKeys(left));
  return videoKeys(right).some((key) => keys.has(key));
}

/** Entries of `others` that play the same video as `subject`, the subject itself included. */
export function sameVideoIds(subject: VideoIdentity, others: readonly VideoIdentity[]): string[] {
  return others.filter((other) => sharesVideo(subject, other)).map((other) => other.id);
}

/** `others` without the subject and without any entry that plays the subject's video. */
export function withoutSameVideo<T extends VideoIdentity>(subject: VideoIdentity, others: readonly T[]): T[] {
  return others.filter((other) => !sharesVideo(subject, other));
}

/**
 * Keep the first of every group of entries that share a video. Order is kept.
 * `held` are entries already on the judge's list; a candidate that matches any of them is dropped.
 */
export function distinctVideos<T extends VideoIdentity>(candidates: readonly T[], held: readonly VideoIdentity[] = []): T[] {
  const kept: T[] = [];
  for (const candidate of candidates) {
    if (held.some((other) => sharesVideo(candidate, other))) continue;
    if (kept.some((other) => sharesVideo(candidate, other))) continue;
    kept.push(candidate);
  }
  return kept;
}
