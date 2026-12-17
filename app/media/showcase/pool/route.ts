import { prisma } from "@/lib/db";
import { isEnvelopedPath } from "@/lib/envelope";
import { streamPrivateBlob } from "@/lib/private-blob";

export const runtime = "nodejs";

/**
 * One enveloped Pool Ride, with no athlete name on the response.
 * Home and practice use it. The picture is never flipped.
 */
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  const entry = await prisma.entry
    .findFirst({
      where: {
        ...(id ? { id } : {}),
        theme: { slug: "wave-pool" },
        media: { is: { envelopedPath: { startsWith: "enveloped/" } } },
      },
      select: { media: { select: { envelopedPath: true } } },
      orderBy: { createdAt: "desc" },
    })
    .catch(() => null);
  const path = entry?.media?.envelopedPath;
  if (!isEnvelopedPath(path)) return new Response("Not found", { status: 404 });
  const served = await streamPrivateBlob(path, "video/mp4", request.headers.get("range"));
  if (!served) return new Response("Not found", { status: 404 });
  const headers = new Headers(served.headers);
  headers.set("X-Robots-Tag", "noindex");
  headers.delete("Content-Disposition");
  return new Response(served.body, { status: served.status, headers });
}
