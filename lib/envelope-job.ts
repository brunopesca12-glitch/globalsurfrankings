import { get, put, del } from "@vercel/blob";
import { after } from "next/server";
import { ORIGINAL_BLOB_ACCESS } from "@/lib/blob-access";
import { blobReadWriteToken } from "@/lib/blob-token";
import { themeBySlug } from "@/lib/catalogue";
import { prisma } from "@/lib/db";
import { ENVELOPE_MARK, ENVELOPED_PREFIX, envelopeCaption, envelopeIsCurrent, isEnvelopedPath, type EnvelopeCaption } from "@/lib/envelope";
import { renderEnvelope, type EnvelopeRenderSpec } from "@/lib/envelope-render";
import { envelopeSpecForEntry } from "@/lib/envelope-spec";
import { coverMarkFor, coverReadingForEntry } from "@/lib/pool-tube-recheck";
import { publishedEnvelopeShouldMute } from "@/lib/publication-audio";
import { fitsInFunctionTmp } from "@/lib/upload-limit";
import { privateBlobSize, signPrivateBlobPath } from "@/lib/private-blob";

/**
 * Automatic envelope (Bruno 12/12 16:15): once the robot has cleared an upload (reviewStatus CLEAR), the platform
 * renders the enveloped copy itself and fills EntryMedia.envelopedPath. No manual step.
 *
 * - Runs after the response (next/server after()), so the upload and its confirmation are not slower.
 * - Triggers: the upload itself (app/actions/entry.ts), the desk clearing a held wave (app/actions/review.ts),
 *   and, as a retry, the owner opening My Waves while a cleared wave still has no envelope (app/my-waves/page.tsx).
 * - One render per wave: envelopedPath holds a claim ("rendering:<ms>") while it runs. Every reader only accepts an
 *   enveloped/ path (lib/envelope.ts isEnvelopedPath), so a claim reads as "not ready yet". A claim older than
 *   CLAIM_STALE_MS (a render that died with its function) can be taken again.
 * - Reads the stored public remux (EntryMedia) and writes enveloped/<entry>-<suffix>.mp4 to the same private Blob store
 *   (lib/blob-token.ts picks the staging store on staging). The original is never changed.
 * - Judges never read envelopedPath (app/judge/*, lib/judge-video.ts).
 */
export const ENVELOPE_CLAIM_PREFIX = "rendering:";
export const CLAIM_STALE_MS = 10 * 60 * 1000;

export function envelopeClaim(nowMs: number): string {
  return `${ENVELOPE_CLAIM_PREFIX}${String(nowMs).padStart(13, "0")}`;
}

/** True when a first render may start. A stored enveloped/ file is left as it is. */
export function envelopeNeeded(path: string | null | undefined, nowMs: number): boolean {
  const value: string = typeof path === "string" ? path : "";
  // String(...) so the type guard does not narrow value itself.
  if (isEnvelopedPath(String(value))) return false;
  if (!value) return true;
  if (!value.startsWith(ENVELOPE_CLAIM_PREFIX)) return true;
  return value < envelopeClaim(nowMs - CLAIM_STALE_MS);
}

export type EnvelopeOutcome =
  | "rendered"
  | "already"
  | "busy"
  | "not-cleared"
  | "no-media"
  | "no-store"
  | "lost-claim"
  | "failed";

export type EnvelopeDeps = {
  now: () => number;
  readMedia: (media: { blobPath: string | null; bytes: Uint8Array | null }) => Promise<Uint8Array | { url: string } | null>;
  render: (
    bytes: Uint8Array | { url: string },
    caption: EnvelopeCaption,
    spec: EnvelopeRenderSpec,
    options?: { muteAudio?: boolean },
  ) => Promise<{ bytes: Uint8Array; ms: number }>;
  store: (entryId: string, bytes: Uint8Array, mark?: string) => Promise<string | null>;
  remove: (pathname: string) => Promise<void>;
};

async function readPrivateBlob(pathname: string): Promise<Uint8Array | null> {
  const token = blobReadWriteToken();
  if (!token) return null;
  const result = await get(pathname, { access: ORIGINAL_BLOB_ACCESS, token });
  if (!result || result.statusCode !== 200 || !result.stream) return null;
  const buffer = Buffer.from(await new Response(result.stream).arrayBuffer());
  return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
}

export const defaultEnvelopeDeps: EnvelopeDeps = {
  now: () => Date.now(),
  readMedia: async (media) => {
    if (media.blobPath) {
      const size = await privateBlobSize(media.blobPath);
      if (size != null && !fitsInFunctionTmp(size)) {
        const url = await signPrivateBlobPath(media.blobPath);
        return url ? { url } : null;
      }
      return readPrivateBlob(media.blobPath);
    }
    return media.bytes && media.bytes.byteLength > 0 ? media.bytes : null;
  },
  render: (bytes, caption, spec, options) => renderEnvelope(bytes, caption, spec, options),
  store: async (entryId, bytes, mark = ENVELOPE_MARK) => {
    const token = blobReadWriteToken();
    if (!token) return null;
    const safe = entryId.replace(/[^A-Za-z0-9_-]/g, "") || "wave";
    const stored = await put(`${ENVELOPED_PREFIX}${safe}${mark}.mp4`, Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength), {
      access: ORIGINAL_BLOB_ACCESS,
      token,
      contentType: "video/mp4",
      addRandomSuffix: true,
    });
    return stored.pathname;
  },
  remove: async (pathname) => {
    const token = blobReadWriteToken();
    if (token) await del(pathname, { token }).catch(() => undefined);
  },
};

function log(outcome: EnvelopeOutcome, entryId: string, extra = ""): EnvelopeOutcome {
  const line = `gsr-envelope result=${outcome} entry=${entryId}${extra ? ` ${extra}` : ""}`;
  if (outcome === "failed" || outcome === "lost-claim") console.error(line);
  else console.info(line);
  return outcome;
}

/** Renders and stores the envelope of one cleared wave, once. Safe to call again; it never throws. */
export async function ensureEnvelope(entryId: string, deps: EnvelopeDeps = defaultEnvelopeDeps): Promise<EnvelopeOutcome> {
  const entry = await prisma.entry.findUnique({
    where: { id: entryId },
    select: {
      id: true,
      reviewStatus: true,
      modalityCheck: true,
      modalityNote: true,
      category: true,
      sex: true,
      spot: true,
      theme: { select: { slug: true, name: true } },
      isoYear: true,
      isoWeek: true,
      season: { select: { vintage: true, startsOn: true } },
      athlete: { select: { displayName: true } },
      media: { select: { envelopedPath: true, blobPath: true, bytes: true } },
    },
  });
  if (!entry?.media) return log("no-media", entryId);
  if (entry.reviewStatus !== "CLEAR") return log("not-cleared", entryId);
  // A stored envelope stays. New cover and audio rules apply only when the first envelope is rendered.
  if (isEnvelopedPath(entry.media.envelopedPath)) return "already";
  const now = deps.now();
  if (!envelopeNeeded(entry.media.envelopedPath, now) && !envelopeIsCurrent(entry.media.envelopedPath)) return "busy";

  const previous = entry.media.envelopedPath;
  const claim = envelopeClaim(now);
  const stale = envelopeClaim(now - CLAIM_STALE_MS);
  const claimed = await prisma.entryMedia.updateMany({
    where: {
      entryId,
      OR: [
        { envelopedPath: null },
        { envelopedPath: { startsWith: ENVELOPE_CLAIM_PREFIX, lt: stale } },
        { envelopedPath: { startsWith: ENVELOPED_PREFIX }, NOT: { envelopedPath: { contains: ENVELOPE_MARK } } },
        {
          entry: { theme: { slug: "pool-tube" } },
          envelopedPath: { startsWith: ENVELOPED_PREFIX, contains: ENVELOPE_MARK },
          NOT: {
            OR: [
              { envelopedPath: { contains: "-cv-pool-tube" } },
              { envelopedPath: { contains: "-cv-pool-frontside-lines" } },
              { envelopedPath: { contains: "-cv-pool-backside-lines" } },
            ],
          },
        },
      ],
    },
    data: { envelopedPath: claim },
  });
  if (claimed.count !== 1) return "busy";

  const release = () =>
    prisma.entryMedia.updateMany({ where: { entryId, envelopedPath: claim }, data: { envelopedPath: previous && isEnvelopedPath(previous) ? previous : null } }).catch(() => undefined);
  let stored: string | null = null;
  try {
    const source = await deps.readMedia({ blobPath: entry.media.blobPath, bytes: entry.media.bytes });
    if (!source) {
      await release();
      return log(blobReadWriteToken() ? "failed" : "no-store", entryId, "step=read");
    }
    const caption = envelopeCaption({
      themeName: themeBySlug(entry.theme.slug)?.name ?? entry.theme.name,
      category: entry.category,
      sex: entry.sex,
      displayName: entry.athlete.displayName,
      spot: entry.spot,
    });
    // New standard (item 11): cover with the column-2 week name and the wave's own week and season. No sponsor
    // exists in data at launch, so every sponsor slot stays empty; the stored file is the main-ranking envelope.
    const coverReading = entry.theme.slug === "pool-tube" ? await coverReadingForEntry(entryId, entry.media.envelopedPath) : null;
    const spec = envelopeSpecForEntry({
      themeSlug: entry.theme.slug,
      isoYear: entry.isoYear,
      isoWeek: entry.isoWeek,
      seasonVintage: entry.season.vintage,
      seasonStartsOn: entry.season.startsOn,
      reviewStatus: entry.reviewStatus,
      modalityCheck: entry.modalityCheck,
      modalityNote: entry.modalityNote,
      coverReading,
    });
    const muteAudio = await publishedEnvelopeShouldMute(entryId, source);
    const rendered = await deps.render(source, caption, spec, { muteAudio });
    stored = await deps.store(entryId, rendered.bytes, `${ENVELOPE_MARK}${coverMarkFor(entry.theme.slug, coverReading)}`);
    if (!stored) {
      await release();
      return log("no-store", entryId, "step=store");
    }
    if (!isEnvelopedPath(stored)) {
      await deps.remove(stored);
      await release();
      return log("failed", entryId, "step=path");
    }
    const set = await prisma.entryMedia.updateMany({ where: { entryId, envelopedPath: claim }, data: { envelopedPath: stored } });
    if (set.count !== 1) {
      await deps.remove(stored);
      return log("lost-claim", entryId);
    }
    return log("rendered", entryId, `ms=${rendered.ms} bytes=${rendered.bytes.byteLength}`);
  } catch (error) {
    if (stored) await deps.remove(stored);
    await release();
    const kind = error instanceof Error ? error.name || "Error" : "unknown";
    const step = error && typeof error === "object" && "step" in error ? String((error as { step: unknown }).step) : "render";
    return log("failed", entryId, `step=${step} kind=${kind}`);
  }
}

/**
 * Schedules ensureEnvelope after the current response (upload, desk clear, My Waves). Outside a request
 * (scripts, tests) after() is not available and nothing is scheduled.
 */
export function scheduleEnvelope(entryId: string): boolean {
  try {
    after(async () => {
      await ensureEnvelope(entryId);
    });
    return true;
  } catch {
    return false;
  }
}
