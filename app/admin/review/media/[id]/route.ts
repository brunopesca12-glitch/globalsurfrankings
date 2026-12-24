import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PRIVATE_NO_STORE } from "@/lib/judge-video";
import { playbackFor } from "@/lib/playback";
import { streamPrivateBlob } from "@/lib/private-blob";
import { serveStoredVideo, videoBytesResponse } from "@/lib/serve-video";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function hidden(): Response {
  return new Response("Not found", { status: 404, headers: PRIVATE_NO_STORE });
}

function privateVideo(served: Response): Response {
  const headers = new Headers(served.headers);
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Robots-Tag", "noindex, nofollow");
  return new Response(served.body, { status: served.status, headers });
}

async function servePrivateFootage(entryId: string, rangeHeader: string | null): Promise<Response | null> {
  const footage = await prisma.privateFootage.findUnique({
    where: { entryId },
    select: { bytes: true, blobPath: true, mimeType: true },
  });
  if (!footage) return null;
  if (footage.bytes && footage.bytes.byteLength > 0) {
    return videoBytesResponse(footage.bytes, footage.mimeType, rangeHeader);
  }
  if (footage.blobPath) return streamPrivateBlob(footage.blobPath, footage.mimeType, rangeHeader);
  return null;
}

/** Original wave for the desk. Passkey admin only. Never a public or judge URL. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN" || session.user.amr !== "passkey") return hidden();
  const { id } = await params;
  const entry = await prisma.entry.findUnique({
    where: { id },
    select: { id: true, videoUrl: true },
  });
  if (!entry) return hidden();
  const range = request.headers.get("range");
  const stored = entry.videoUrl.startsWith("/media/entries/") ? entry.videoUrl : `/media/entries/${entry.id}`;
  if (playbackFor(entry.videoUrl).kind === "file" || entry.videoUrl.startsWith("/media/entries/")) {
    const served = (await serveStoredVideo(stored, range)) ?? (await servePrivateFootage(entry.id, range));
    return served ? privateVideo(served) : hidden();
  }
  const external = (await serveStoredVideo(entry.videoUrl, range)) ?? (await servePrivateFootage(entry.id, range));
  return external ? privateVideo(external) : hidden();
}
