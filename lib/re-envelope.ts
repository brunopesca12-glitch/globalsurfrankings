import { get, put, del } from "@vercel/blob";
import type { Prisma, ReviewStatus } from "@prisma/client";
import { ORIGINAL_BLOB_ACCESS } from "@/lib/blob-access";
import { blobReadWriteToken } from "@/lib/blob-token";
import { themeBySlug } from "@/lib/catalogue";
import { prisma } from "@/lib/db";
import { ENVELOPE_MARK, ENVELOPED_PREFIX, envelopeCaption, envelopeIsCurrent, isEnvelopedPath } from "@/lib/envelope";
import { renderEnvelope } from "@/lib/envelope-render";
import { envelopeSpecForEntry } from "@/lib/envelope-spec";
import { poolTubeCoverAllowed, recheckStoredPoolTube } from "@/lib/pool-tube-recheck";

/** Marks an envelope rendered with the current 1.5 s readable cards and Art. 32 design. */
export const REENVELOPE_MARK = ENVELOPE_MARK;

export const REENVELOPE_DEFAULT_LIMIT = 5;
export const REENVELOPE_MAX_LIMIT = 8;

/**
 * Waves that already have a stored envelope keep it through desk review.
 * Re-rendering does not change the ranking modality. A fresh Pool Tube reading with no tube
 * holds the wave for human review and does not write a Pool Tube cover.
 */
export const REENVELOPE_ELIGIBLE_STATUSES: ReviewStatus[] = ["CLEAR", "PENDING_REVIEW"];

export type ReEnvelopeCandidate = {
  reviewStatus: string;
  media: { envelopedPath: string | null; blobPath: string | null; bytes: Uint8Array | null } | null;
};

/** Original upload lives on blobPath, or on bytes for rows stored before private Blob. */
export function hasOriginalUpload(media: { blobPath: string | null; bytes: Uint8Array | null } | null | undefined): boolean {
  if (!media) return false;
  if (typeof media.blobPath === "string" && media.blobPath.length > 0) return true;
  return Boolean(media.bytes && media.bytes.byteLength > 0);
}

/**
 * Shared eligibility for the worker, remaining count, and /admin/review counter:
 * CLEAR or PENDING_REVIEW, an existing enveloped/ path, and an original upload.
 */
export function isReEnvelopeCandidate(entry: ReEnvelopeCandidate): boolean {
  if (entry.reviewStatus !== "CLEAR" && entry.reviewStatus !== "PENDING_REVIEW") return false;
  if (!entry.media || !isEnvelopedPath(entry.media.envelopedPath)) return false;
  return hasOriginalUpload(entry.media);
}

/** Prisma where used by reEnvelopeBatch and countEnvelopesNeedingRefresh. */
export function reEnvelopeEligibilityWhere(entryIds: string[] = []): Prisma.EntryWhereInput {
  return {
    reviewStatus: { in: REENVELOPE_ELIGIBLE_STATUSES },
    media: {
      is: {
        envelopedPath: { startsWith: ENVELOPED_PREFIX },
        OR: [{ blobPath: { not: null } }, { bytes: { not: null } }],
      },
    },
    ...(entryIds.length > 0 ? { id: { in: entryIds } } : {}),
  };
}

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
  return envelopeIsCurrent(path);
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
  if (!isEnvelopedPath(path)) return false;
  if (force) return true;
  return !alreadyReEnveloped(path);
}

const reEnvelopeSelect = {
  id: true,
  reviewStatus: true,
  modalityCheck: true,
  modalityNote: true,
  category: true,
  sex: true,
  spot: true,
  isoYear: true,
  isoWeek: true,
  theme: { select: { slug: true, name: true } },
  season: { select: { vintage: true, startsOn: true } },
  athlete: { select: { displayName: true } },
  media: { select: { envelopedPath: true, blobPath: true, bytes: true } },
} as const;

async function loadReEnvelopeCandidates(entryIds: string[] = []) {
  const rows = await prisma.entry.findMany({
    where: reEnvelopeEligibilityWhere(entryIds),
    select: reEnvelopeSelect,
    orderBy: { id: "asc" },
  });
  return rows.filter((row) => isReEnvelopeCandidate(row));
}

/**
 * Re-render envelopes from each wave's original upload. Never mirrors, never
 * trims the wave. Batches so one call stays inside the serverless timeout.
 * CLEAR and PENDING_REVIEW waves that already have an envelope are included;
 * reviewStatus is never written.
 */
export async function reEnvelopeBatch(input: ReEnvelopeInput = {}): Promise<ReEnvelopeResult> {
  const limit = parseReEnvelopeLimit(input.limit ?? REENVELOPE_DEFAULT_LIMIT);
  const force = input.force === true;
  const wanted = (input.entryIds ?? []).map((id) => id.trim()).filter(Boolean);

  const rows = await loadReEnvelopeCandidates(wanted);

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
      if (entry.theme.slug === "pool-tube") {
        await recheckStoredPoolTube(entry.id);
        const fresh = await prisma.entry.findUnique({
          where: { id: entry.id },
          select: { reviewStatus: true, modalityCheck: true, modalityNote: true },
        });
        if (
          !fresh ||
          !poolTubeCoverAllowed({
            themeSlug: entry.theme.slug,
            reviewStatus: fresh.reviewStatus,
            modalityCheck: fresh.modalityCheck,
            modalityNote: fresh.modalityNote,
          })
        ) {
          failed.push({ id: entry.id, reason: "no-tube" });
          continue;
        }
        entry.reviewStatus = fresh.reviewStatus;
        entry.modalityCheck = fresh.modalityCheck;
        entry.modalityNote = fresh.modalityNote;
      }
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
        reviewStatus: entry.reviewStatus,
        modalityCheck: entry.modalityCheck,
        modalityNote: entry.modalityNote,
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
      // reviewStatus is intentionally left untouched: PENDING_REVIEW stays PENDING_REVIEW, CLEAR stays CLEAR.
      if (isEnvelopedPath(previous) && previous !== stored) await removeBlob(previous);
      processed.push(entry.id);
      envelopedPaths[entry.id] = stored;
    } catch {
      failed.push({ id: entry.id, reason: "render" });
    }
  }

  const remainingRows = await loadReEnvelopeCandidates(wanted);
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
  const rows = await loadReEnvelopeCandidates();
  return rows.filter((row) => needsRender(row.media?.envelopedPath, false)).length;
}
