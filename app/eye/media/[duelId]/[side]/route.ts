import { prisma } from "@/lib/db";
import { respondWithVideo } from "@/lib/judge-media";
import { accessForBirth, X_ROBOTS_NOINDEX } from "@/lib/minor-privacy";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ duelId: string; side: string }> },
) {
  const { duelId, side } = await params;
  if (side !== "left" && side !== "right") return new Response("Not found", { status: 404 });
  const duel = await prisma.calibrationDuel.findFirst({
    where: { id: duelId, higher: { not: null } },
    select: {
      id: true,
      leftEntry: {
        select: {
          id: true,
          videoUrl: true,
          athlete: { select: { birthDate: true, user: { select: { accountStatus: true } } } },
        },
      },
      rightEntry: {
        select: {
          id: true,
          videoUrl: true,
          athlete: { select: { birthDate: true, user: { select: { accountStatus: true } } } },
        },
      },
    },
  });
  if (!duel) return new Response("Not found", { status: 404 });
  const entry = side === "left" ? duel.leftEntry : duel.rightEntry;
  const access = accessForBirth(entry.athlete.birthDate, entry.athlete.user.accountStatus);
  if (!access.publicVideo) {
    return new Response("Not found", { status: 404, headers: { "X-Robots-Tag": X_ROBOTS_NOINDEX } });
  }
  return respondWithVideo(entry.videoUrl, request, `${duel.id}:${side}`);
}
