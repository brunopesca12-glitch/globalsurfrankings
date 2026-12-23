import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { envelopeCaption, envelopeCoverIsCurrent, envelopeDownloadName, envelopeIsCurrent, isEnvelopedPath } from "@/lib/envelope";
import { envelopeSponsorsFor } from "@/lib/envelope-sponsors";
import { renderEnvelope } from "@/lib/envelope-render";
import { envelopeSpecForEntry } from "@/lib/envelope-spec";
import { PRIVATE_NO_STORE } from "@/lib/judge-video";
import { athleteAccess, waveFileAudience, X_ROBOTS_NOINDEX } from "@/lib/minor-privacy";
import { streamPrivateBlob } from "@/lib/private-blob";
import { reEnvelopeBatch } from "@/lib/re-envelope";
import { coverDecisionIsClear, coverReadingForEntry } from "@/lib/pool-tube-recheck";
import { themeBySlug } from "@/lib/catalogue";
import { get } from "@vercel/blob";
import { ORIGINAL_BLOB_ACCESS } from "@/lib/blob-access";
import { blobReadWriteToken } from "@/lib/blob-token";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * The enveloped copy of an entry's wave, for the public pages and the download button.
 * Same audience rule as /media/entries/[id]. Only an enveloped/ path is served here; the original is untouched.
 * A stored envelope with the old design or the short card timing is re-rendered before it is served.
 * ?sub=<tag> adds the 1.5 s sub-ranking card only when that sub-ranking has a sponsor and this wave is shown in it.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entry = await prisma.entry.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      reviewStatus: true,
      modalityCheck: true,
      modalityNote: true,
      category: true,
      sex: true,
      spot: true,
      spotTag: true,
      isoYear: true,
      isoWeek: true,
      theme: { select: { slug: true, name: true } },
      season: { select: { vintage: true, startsOn: true } },
      athlete: {
        select: {
          userId: true,
          slug: true,
          displayName: true,
          birthDate: true,
          user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
        },
      },
      media: { select: { envelopedPath: true, blobPath: true, bytes: true } },
    },
  });
  if (!entry) return new Response("Not found", { status: 404 });
  const access = athleteAccess({
    birthDate: entry.athlete.birthDate,
    accountStatus: entry.athlete.user.accountStatus,
    signedUpMinor: entry.athlete.user.signedUpMinor,
    publicOptIn: entry.athlete.user.publicOptIn,
  });
  const placed = entry.status === "PLACED";
  // An unplaced wave is not public, even when the athlete's placed videos are.
  const session = placed && access.publicVideo ? null : await auth();
  const audience = waveFileAudience({
    placed,
    publicVideo: access.publicVideo,
    viewerId: session?.user?.id,
    ownerId: entry.athlete.userId,
    viewerRole: session?.user?.role,
  });
  if (audience === "hidden") return new Response("Not found", { status: 404, headers: PRIVATE_NO_STORE });

  let path = entry.media?.envelopedPath;
  if (isEnvelopedPath(path) && !envelopeIsCurrent(path)) {
    await reEnvelopeBatch({ entryIds: [entry.id], limit: 1 }).catch(() => undefined);
    const refreshed = await prisma.entryMedia.findUnique({ where: { entryId: entry.id }, select: { envelopedPath: true } });
    path = refreshed?.envelopedPath ?? path;
  }
  if (entry.theme.slug === "pool-tube" && isEnvelopedPath(path) && envelopeIsCurrent(path) && !envelopeCoverIsCurrent(path, entry.theme.slug)) {
    const reading = await coverReadingForEntry(entry.id, path).catch(() => null);
    if (coverDecisionIsClear(reading)) {
      await reEnvelopeBatch({ entryIds: [entry.id], limit: 1, force: true }).catch(() => undefined);
      const refreshed = await prisma.entryMedia.findUnique({ where: { entryId: entry.id }, select: { envelopedPath: true } });
      path = refreshed?.envelopedPath ?? path;
    }
  }
  if (!isEnvelopedPath(path)) return new Response("Not found", { status: 404 });

  const subTag = new URL(request.url).searchParams.get("sub");
  const sponsors = envelopeSponsorsFor({ themeSlug: entry.theme.slug, subRankingTag: subTag, context: "sub-ranking" });
  const inSponsoredSub =
    Boolean(subTag) &&
    Boolean(sponsors.subRanking) &&
    Boolean(entry.spotTag) &&
    entry.spotTag!.replace(/^#/, "").toLowerCase() === subTag!.replace(/^#/, "").toLowerCase();

  if (inSponsoredSub) {
    const source = await readOriginal(entry.media);
    if (source) {
      const caption = envelopeCaption({
        themeName: themeBySlug(entry.theme.slug)?.name ?? entry.theme.name,
        category: entry.category,
        sex: entry.sex,
        displayName: entry.athlete.displayName,
        spot: entry.spot,
      });
      const coverReading = entry.theme.slug === "pool-tube" ? await coverReadingForEntry(entry.id, path) : null;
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
        subRankingTag: subTag,
        context: "sub-ranking",
      });
      const rendered = await renderEnvelope(source, caption, spec).catch(() => null);
      if (rendered) {
        const headers = new Headers({
          "Content-Type": "video/mp4",
          "Cache-Control": "private, no-store",
        });
        if (new URL(request.url).searchParams.get("download") === "1") {
          headers.set("Content-Disposition", `attachment; filename="${envelopeDownloadName(entry.athlete.slug, entry.id)}"`);
        }
        if (!placed || !access.publicVideo) headers.set("X-Robots-Tag", X_ROBOTS_NOINDEX);
        return new Response(Buffer.from(rendered.bytes), { status: 200, headers });
      }
    }
  }

  const served = await streamPrivateBlob(path, "video/mp4", request.headers.get("range"));
  if (!served) return new Response("Not found", { status: 404 });
  const headers = new Headers(served.headers);
  if (new URL(request.url).searchParams.get("download") === "1") {
    headers.set("Content-Disposition", `attachment; filename="${envelopeDownloadName(entry.athlete.slug, entry.id)}"`);
  }
  if (!placed || !access.publicVideo) headers.set("X-Robots-Tag", X_ROBOTS_NOINDEX);
  return new Response(served.body, { status: served.status, headers });
}

async function readOriginal(media: { blobPath: string | null; bytes: Uint8Array | null } | null): Promise<Uint8Array | null> {
  if (!media) return null;
  if (media.blobPath) {
    const token = blobReadWriteToken();
    if (!token) return null;
    const result = await get(media.blobPath, { access: ORIGINAL_BLOB_ACCESS, token });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    const buffer = Buffer.from(await new Response(result.stream).arrayBuffer());
    return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  }
  return media.bytes && media.bytes.byteLength > 0 ? media.bytes : null;
}
