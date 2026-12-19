import { get, put, del } from "@vercel/blob";
import { ORIGINAL_BLOB_ACCESS } from "@/lib/blob-access";
import { blobReadWriteToken } from "@/lib/blob-token";
import { themeBySlug } from "@/lib/catalogue";
import { prisma } from "@/lib/db";
import { ENVELOPED_PREFIX, envelopeCaption, isEnvelopedPath } from "@/lib/envelope";
import { renderEnvelope } from "@/lib/envelope-render";
import { envelopeSpecForEntry } from "@/lib/envelope-spec";

/** Marks an envelope rendered with the current back cover ("The best wave wins."). */
export const REENVELOPE_MARK = "-bestwave";

export const REENVELOPE_DEFAULT_LIMIT = 5;
export const REENVELOPE_MAX_LIMIT = 8;

export type ReEnvelopeInput = {
  limit?: number;
  entryIds?: string[];
  force?: boolean;
};

export type ReEnvelopeResult = {
  processed: string[];
  envelopedPaths: Record<string, string>;
  remaining: number;
  remainingIds: string[];
  failed: { id: string; reason: string }[];
};

export function parseReEnvelopeLimit(raw: unknown): number {
  const value = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : NaN;
  if (!Number.isInteger(value) || value < 1) return REENVELOPE_DEFAULT_LIMIT;
  return Math.min(value, REENVELOPE_MAX_LIMIT);
}

export function alreadyReEnveloped(path: string | null | undefined): boolean {
  return typeof path === "string" && path.includes(REENVELOPE_MARK);
}

async function readPrivateBlob(pathname: string): Promise<Uint8Array | null> {
  const token = blobReadWriteToken();
  if (!token) return null;
  const result = await get(pathname, { access: ORIGINAL_BLOB_ACCESS, token });
  if (!result || result.statusCode !== 200 || !result.stream) return null;
  const buffer = Buffer.from(await new Response(result.stream).arrayBuffer());
  return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
}

async function readOriginal(media: { blobPath: string | null; bytes: Uint8Array | null }): Promise<Uint8Array | null> {
  if (media.blobPath) return readPrivateBlob(media.blobPath);
  return media.bytes && media.bytes.byteLength > 0 ? media.bytes : null;
}

async function storeEnvelope(entryId: string, bytes: Uint8Array): Promise<string | null> {
  const token = blobReadWriteToken();
  if (!token) return null;
  const safe = entryId.replace(/[^A-Za-z0-9_-]/g, "") || "wave";
  const stored = await put(`${ENVELOPED_PREFIX}${safe}${REENVELOPE_MARK}.mp4`, Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength), {
    access: ORIGINAL_BLOB_ACCESS,
    token,
    contentType: "video/mp4",
    addRandomSuffix: true,
  });
  return stored.pathname;
}

async function removeBlob(pathname: string): Promise<void> {
  const token = blobReadWriteToken();
  if (token) await del(pathname, { token }).catch(() => undefined);
}

function needsRender(path: string | null | undefined, force: boolean): boolean {
  if (!isEnvelopedPath(path)) return true;
  if (force) return true;
  return !alreadyReEnveloped(path);
}

/**
 * Re-render envelopes from each wave's original upload. Never mirrors, never
 * trims the wave. Batches so one call stays inside the serverless timeout.
 */
export async function reEnvelopeBatch(input: ReEnvelopeInput = {}): Promise<ReEnvelopeResult> {
  const limit = parseReEnvelopeLimit(input.limit ?? REENVELOPE_DEFAULT_LIMIT);
  const force = input.force === true;
  const wanted = (input.entryIds ?? []).map((id) => id.trim()).filter(Boolean);

  const rows = await prisma.entry.findMany({
    where: {
      reviewStatus: "CLEAR",
      media: { isNot: null },
      ...(wanted.length > 0 ? { id: { in: wanted } } : {}),
    },
    select: {
      id: true,
      category: true,
      sex: true,
      spot: true,
      isoYear: true,
      isoWeek: true,
      theme: { select: { slug: true, name: true } },
      season: { select: { vintage: true, startsOn: true } },
      athlete: { select: { displayName: true } },
      media: { select: { envelopedPath: true, blobPath: true, bytes: true } },
    },
    orderBy: { id: "asc" },
  });

  const pending = rows.filter((row) => row.media && needsRender(row.media.envelopedPath, force));
  const batch = pending.slice(0, limit);
  const processed: string[] = [];
  const envelopedPaths: Record<string, string> = {};
  const failed: { id: string; reason: string }[] = [];

  for (const entry of batch) {
    const media = entry.media;
    if (!media) {
      failed.push({ id: entry.id, reason: "no-media" });
      continue;
    }
    const previous = media.envelopedPath;
    try {
      const source = await readOriginal({ blobPath: media.blobPath, bytes: media.bytes });
      if (!source) {
        failed.push({ id: entry.id, reason: "missing-original" });
        continue;
      }
      const caption = envelopeCaption({
        themeName: themeBySlug(entry.theme.slug)?.name ?? entry.theme.name,
        category: entry.category,
        sex: entry.sex,
        displayName: entry.athlete.displayName,
        spot: entry.spot,
      });
      const spec = envelopeSpecForEntry({
        themeSlug: entry.theme.slug,
        isoYear: entry.isoYear,
        isoWeek: entry.isoWeek,
        seasonVintage: entry.season.vintage,
        seasonStartsOn: entry.season.startsOn,
      });
      const rendered = await renderEnvelope(source, caption, spec);
      const stored = await storeEnvelope(entry.id, rendered.bytes);
      if (!stored || !isEnvelopedPath(stored)) {
        if (stored) await removeBlob(stored);
        failed.push({ id: entry.id, reason: "store" });
        continue;
      }
      await prisma.entryMedia.update({
        where: { entryId: entry.id },
        data: { envelopedPath: stored },
      });
      if (isEnvelopedPath(previous) && previous !== stored) await removeBlob(previous);
      processed.push(entry.id);
      envelopedPaths[entry.id] = stored;
    } catch {
      failed.push({ id: entry.id, reason: "render" });
    }
  }

  const remainingRows = await prisma.entry.findMany({
    where: {
      reviewStatus: "CLEAR",
      media: { isNot: null },
      ...(wanted.length > 0 ? { id: { in: wanted } } : {}),
    },
    select: { id: true, media: { select: { envelopedPath: true } } },
    orderBy: { id: "asc" },
  });
  const remainingIds = remainingRows
    .filter((row) => needsRender(row.media?.envelopedPath, false))
    .map((row) => row.id);

  return {
    processed,
    envelopedPaths,
    remaining: remainingIds.length,
    remainingIds,
    failed,
  };
}

export async function countEnvelopesNeedingRefresh(): Promise<number> {
  const rows = await prisma.entryMedia.findMany({
    where: { envelopedPath: { startsWith: ENVELOPED_PREFIX } },
    select: { envelopedPath: true },
  });
  return rows.filter((row) => isEnvelopedPath(row.envelopedPath) && !alreadyReEnveloped(row.envelopedPath)).length;
}
