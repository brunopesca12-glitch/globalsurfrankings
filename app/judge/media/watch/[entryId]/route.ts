import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { nextWatchCookie, watchCookieOptions, watchSecret, WATCH_COOKIE } from "@/lib/judge-watch";
import { prisma } from "@/lib/db";
import { judgeAccessSecret, minorVideoMayBeServed } from "@/lib/judge-access-policy";
import { ballotIdForRankedClip } from "@/lib/judge-queue";
import { judgeVideoDecision, openPairEntryIds, PRIVATE_NO_STORE } from "@/lib/judge-video";
import { refuseMinorVideo } from "@/lib/minor-video-refusal";
import { recordJudgeMinorAccess } from "@/lib/record-judge-access";
import { respondWithVideo } from "@/lib/judge-media";
import { athleteAccess } from "@/lib/minor-privacy";

function withPrivate(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(PRIVATE_NO_STORE)) headers.set(key, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export async function GET(request: Request, { params }: { params: Promise<{ entryId: string }> }) {
  const session = await auth();
  if (!session?.user) return new Response("Not found", { status: 404, headers: PRIVATE_NO_STORE });
  const { entryId } = await params;
  const entry = await prisma.entry.findUnique({
    where: { id: entryId },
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
  });
  if (!entry) return new Response("Not found", { status: 404, headers: PRIVATE_NO_STORE });
  const access = athleteAccess({
    birthDate: entry.athlete.birthDate,
    accountStatus: entry.athlete.user.accountStatus,
    signedUpMinor: entry.athlete.user.signedUpMinor,
    publicOptIn: entry.athlete.user.publicOptIn,
  });
  const minor = access.band === "13-15" || access.band === "16-17";
  const ballots = await prisma.ballot.findMany({
    where: { userId: session.user.id },
    select: { id: true, status: true, entryId: true, boardEntryIds: true, lo: true, hi: true },
  });
  const decision = judgeVideoDecision({ entryId, minor, ballots });
  const open = ballots.find((ballot) => ballot.status === "OPEN" && openPairEntryIds(ballot).includes(entryId));
  const rankBallotId =
    open || decision.status === 200
      ? null
      : await ballotIdForRankedClip(
          session.user.id,
          entryId,
          ballots.filter((ballot) => ballot.status === "OPEN").map((ballot) => ballot.id),
        );
  if (decision.status === 404 && !rankBallotId) return new Response("Not found", { status: 404, headers: decision.headers });
  const logMinor = minor && (decision.status === 200 || Boolean(rankBallotId));
  if (logMinor && !minorVideoMayBeServed(judgeAccessSecret())) return refuseMinorVideo(request, entryId);
  if (logMinor) await recordJudgeMinorAccess(session.user.id, entryId);
  const ballotId = open?.id ?? rankBallotId;
  if (ballotId) {
    const secret = watchSecret();
    const jar = await cookies();
    const token = nextWatchCookie({
      existing: jar.get(WATCH_COOKIE)?.value,
      userId: session.user.id,
      ballotId,
      entryId,
      secret,
    });
    if (token) jar.set(WATCH_COOKIE, token, watchCookieOptions());
  }
  return withPrivate(await respondWithVideo(entry.videoUrl, request, entry.id));
}
