import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { accessForBirth, X_ROBOTS_NOINDEX } from "@/lib/minor-privacy";
import { serveStoredVideo } from "@/lib/serve-video";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entry = await prisma.entry.findUnique({
    where: { id },
    select: {
      id: true,
      athlete: { select: { userId: true, birthDate: true, user: { select: { accountStatus: true } } } },
    },
  });
  if (!entry) return new Response("Not found", { status: 404 });
  const access = accessForBirth(entry.athlete.birthDate, entry.athlete.user.accountStatus);
  if (!access.publicVideo) {
    const session = await auth();
    const owner = session?.user?.id === entry.athlete.userId || session?.user?.role === "ADMIN";
    if (!owner) return new Response("Not found", { status: 404, headers: { "X-Robots-Tag": X_ROBOTS_NOINDEX } });
  }
  const served = await serveStoredVideo(`/media/entries/${id}`, request.headers.get("range"));
  if (!served) return new Response("Not found", { status: 404 });
  if (access.publicVideo) return served;
  const headers = new Headers(served.headers);
  headers.set("X-Robots-Tag", X_ROBOTS_NOINDEX);
  return new Response(served.body, { status: served.status, headers });
}
