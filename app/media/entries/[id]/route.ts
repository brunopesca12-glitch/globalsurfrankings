import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PRIVATE_NO_STORE } from "@/lib/judge-video";
import { athleteAccess, entryMediaAudience, X_ROBOTS_NOINDEX } from "@/lib/minor-privacy";
import { serveStoredVideo } from "@/lib/serve-video";

export const runtime = "nodejs";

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
          birthDate: true,
          user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
        },
      },
    },
  });
  if (!entry || entry.status === "REMOVED") return new Response("Not found", { status: 404 });
  const access = athleteAccess({
    birthDate: entry.athlete.birthDate,
    accountStatus: entry.athlete.user.accountStatus,
    signedUpMinor: entry.athlete.user.signedUpMinor,
    publicOptIn: entry.athlete.user.publicOptIn,
  });
  const session = access.publicVideo ? null : await auth();
  const audience = entryMediaAudience({
    publicVideo: access.publicVideo,
    viewerId: session?.user?.id,
    ownerId: entry.athlete.userId,
    viewerRole: session?.user?.role,
  });
  if (audience === "hidden") return new Response("Not found", { status: 404, headers: PRIVATE_NO_STORE });
  const served = await serveStoredVideo(`/media/entries/${id}`, request.headers.get("range"));
  if (!served) return new Response("Not found", { status: 404 });
  if (access.publicVideo) return served;
  const headers = new Headers(served.headers);
  headers.set("X-Robots-Tag", X_ROBOTS_NOINDEX);
  return new Response(served.body, { status: served.status, headers });
}
