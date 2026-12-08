import { prisma } from "@/lib/db";
import { streamPrivateBlob } from "@/lib/private-blob";
import { floorMsForDurations, WATCH_FLOOR_MS } from "@/lib/watch-floor";

/**
 * Length of a clip from its MP4 header (the `mvhd` box), for the watch floor.
 * Returns null when the bytes hold no readable length. A length outside 0.1 s to 10 min
 * is not trusted: it is most likely random bytes that spell "mvhd".
 */
export function mp4DurationSeconds(bytes: Uint8Array): number | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 4; i + 32 <= bytes.byteLength; i += 1) {
    if (bytes[i] !== 0x6d || bytes[i + 1] !== 0x76 || bytes[i + 2] !== 0x68 || bytes[i + 3] !== 0x64) continue;
    const version = bytes[i + 4];
    let timescale: number;
    let duration: number;
    if (version === 0) {
      if (i + 24 > bytes.byteLength) continue;
      timescale = view.getUint32(i + 16);
      duration = view.getUint32(i + 20);
    } else if (version === 1) {
      if (i + 36 > bytes.byteLength) continue;
      timescale = view.getUint32(i + 24);
      duration = Number(view.getBigUint64(i + 28));
    } else {
      continue;
    }
    if (timescale <= 0) continue;
    const seconds = duration / timescale;
    if (Number.isFinite(seconds) && seconds >= 0.1 && seconds <= 600) return seconds;
  }
  return null;
}

const HEAD_BYTES = 512 * 1024;
const cache = new Map<string, number | null>();
const CACHE_MAX = 2000;
/** Longest we wait on a header read before the floor falls back to 10 s. */
const READ_TIMEOUT_MS = 2_500;

function remember(key: string, value: number | null): void {
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(key, value);
}

async function readRange(blobPath: string, range: string): Promise<Uint8Array | null> {
  const response = await streamPrivateBlob(blobPath, "video/mp4", range);
  if (!response || !response.body) return null;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < HEAD_BYTES + 1) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    chunks.push(value);
    total += value.byteLength;
  }
  await reader.cancel().catch(() => undefined);
  const out = new Uint8Array(Math.min(total, HEAD_BYTES));
  let offset = 0;
  for (const chunk of chunks) {
    const take = Math.min(chunk.byteLength, out.byteLength - offset);
    if (take <= 0) break;
    out.set(chunk.subarray(0, take), offset);
    offset += take;
  }
  return out;
}

/** The header of a faststart file is at the front; otherwise it is at the end. Both are tried. */
async function durationFromBlob(blobPath: string): Promise<number | null> {
  const head = await readRange(blobPath, `bytes=0-${HEAD_BYTES - 1}`);
  const fromHead = head ? mp4DurationSeconds(head) : null;
  if (fromHead != null) return fromHead;
  const tail = await readRange(blobPath, `bytes=-${HEAD_BYTES}`);
  return tail ? mp4DurationSeconds(tail) : null;
}

/** Length in seconds of the file an entry plays, or null when it cannot be read. Cached per file. */
export async function entryClipSeconds(entryId: string): Promise<number | null> {
  try {
    const media = await prisma.entryMedia.findUnique({ where: { entryId }, select: { blobPath: true } });
    if (!media) return null;
    if (media.blobPath) {
      const key = `blob:${media.blobPath}`;
      if (cache.has(key)) return cache.get(key) ?? null;
      const seconds = await Promise.race([
        durationFromBlob(media.blobPath),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), READ_TIMEOUT_MS)),
      ]);
      // A timeout is not remembered: the next ask tries again.
      if (seconds != null) remember(key, seconds);
      return seconds;
    }
    const legacy = await prisma.$queryRaw<{ head: Uint8Array | null }[]>`
      SELECT substring("bytes" from 1 for ${HEAD_BYTES}) AS head FROM "EntryMedia" WHERE "entryId" = ${entryId}`;
    const head = legacy[0]?.head;
    return head ? mp4DurationSeconds(head) : null;
  } catch {
    return null;
  }
}

/**
 * The watch floor for the clips a judge must compare: the longest of them, or 10 s when a
 * length is not known (lib/watch-floor.ts). Never throws.
 */
export async function watchFloorForEntries(entryIds: readonly string[]): Promise<number> {
  const unique = [...new Set(entryIds)];
  if (unique.length === 0) return WATCH_FLOOR_MS;
  const seconds = await Promise.all(unique.map((id) => entryClipSeconds(id)));
  return floorMsForDurations(seconds);
}
