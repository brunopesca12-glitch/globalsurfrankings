import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { respondWithVideo } from "@/lib/judge-media";
import { nextWatchCookie, watchCookieOptions, watchSecret, WATCH_COOKIE } from "@/lib/judge-watch";
import { athleteAccess, X_ROBOTS_NOINDEX } from "@/lib/minor-privacy";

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
          athlete: {
            select: {
              birthDate: true,
              user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
            },
          },
        },
      },
      rightEntry: {
        select: {
          id: true,
          videoUrl: true,
          athlete: {
            select: {
              birthDate: true,
              user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
            },
          },
        },
      },
    },
  });
  if (!duel) return new Response("Not found", { status: 404 });
  const entry = side === "left" ? duel.leftEntry : duel.rightEntry;
  const access = athleteAccess({
    birthDate: entry.athlete.birthDate,
    accountStatus: entry.athlete.user.accountStatus,
    signedUpMinor: entry.athlete.user.signedUpMinor,
    publicOptIn: entry.athlete.user.publicOptIn,
  });
  if (!access.publicVideo) {
    return new Response("Not found", { status: 404, headers: { "X-Robots-Tag": X_ROBOTS_NOINDEX } });
  }
  const session = await auth();
  if (session?.user) {
    const secret = watchSecret();
    const jar = await cookies();
    const token = nextWatchCookie({
      existing: jar.get(WATCH_COOKIE)?.value,
      userId: session.user.id,
      ballotId: `eye:${duel.id}`,
      entryId: entry.id,
      secret,
    });
    if (token) jar.set(WATCH_COOKIE, token, watchCookieOptions());
  }
  return respondWithVideo(entry.videoUrl, request, `${duel.id}:${side}`);
}
