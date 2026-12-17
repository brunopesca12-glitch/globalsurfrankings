import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { envelopeDownloadName, isEnvelopedPath } from "@/lib/envelope";
import { PRIVATE_NO_STORE } from "@/lib/judge-video";
import { athleteAccess, waveFileAudience, X_ROBOTS_NOINDEX } from "@/lib/minor-privacy";
import { streamPrivateBlob } from "@/lib/private-blob";

export const runtime = "nodejs";

/**
 * The enveloped copy of an entry's wave, for the public pages and the download button.
 * Same audience rule as /media/entries/[id]. Only an enveloped/ path is served here; the original is untouched.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entry = await prisma.entry.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      athlete: {
        select: {
          userId: true,
          slug: true,
          birthDate: true,
          user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
        },
      },
      media: { select: { envelopedPath: true } },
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
  const path = entry.media?.envelopedPath;
  if (!isEnvelopedPath(path)) return new Response("Not found", { status: 404 });
  const served = await streamPrivateBlob(path, "video/mp4", request.headers.get("range"));
  if (!served) return new Response("Not found", { status: 404 });
  const headers = new Headers(served.headers);
  if (new URL(request.url).searchParams.get("download") === "1") {
    headers.set("Content-Disposition", `attachment; filename="${envelopeDownloadName(entry.athlete.slug, entry.id)}"`);
  }
  if (!placed || !access.publicVideo) headers.set("X-Robots-Tag", X_ROBOTS_NOINDEX);
  return new Response(served.body, { status: served.status, headers });
}
