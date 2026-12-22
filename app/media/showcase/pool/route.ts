import { prisma } from "@/lib/db";
import { isEnvelopedPath } from "@/lib/envelope";
import { streamPrivateBlob } from "@/lib/private-blob";
import { HOME_SHOWCASE_FILE, HOME_SHOWCASE_ID, streamShowcaseFile } from "@/lib/showcase-file";

export const runtime = "nodejs";

function hashCode(value: string): number {
  let hash = 0;
  for (const char of value) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return hash;
}

/**
 * One enveloped Pool Tube, with no athlete name on the response.
 * Home and practice use it. The picture is never flipped.
 * The homepage clip is the approved Art. 32 envelope of the whole Pool Tube master.
 */
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  if (id === HOME_SHOWCASE_ID) {
    const local = await streamShowcaseFile(HOME_SHOWCASE_FILE, request.headers.get("range")).catch(() => null);
    if (!local) return new Response("Not found", { status: 404 });
    return local;
  }
  const entry = await prisma.entry
    .findFirst({
      where: {
        ...(id ? { id } : {}),
        theme: { slug: "pool-tube" },
        media: { is: { envelopedPath: { startsWith: "enveloped/" } } },
      },
      select: { media: { select: { envelopedPath: true } } },
      orderBy: { createdAt: "desc" },
    })
    .catch(() => null);
  const path = entry?.media?.envelopedPath;
  if (!isEnvelopedPath(path)) return new Response("Not found", { status: 404 });
  const served = await streamPrivateBlob(path, "video/mp4", request.headers.get("range"));
  if (!served) {
    const demo = ["ocean", "gold", "foam", "sand"][Math.abs(hashCode(id ?? path)) % 4];
    const local = await streamShowcaseFile(`${process.cwd()}/public/demo-waves/${demo}.mp4`, request.headers.get("range")).catch(() => null);
    if (!local) return new Response("Not found", { status: 404 });
    return local;
  }
  const headers = new Headers(served.headers);
  headers.set("X-Robots-Tag", "noindex");
  headers.delete("Content-Disposition");
  return new Response(served.body, { status: served.status, headers });
}
