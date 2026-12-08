import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { rememberWatch, watchSecret } from "@/lib/judge-watch";
import { openBallotWatchKeep } from "@/lib/watch-keep";
import { probeInsertion } from "@/lib/binary-insertion";
import { prisma } from "@/lib/db";
import { judgeAccessSecret, minorVideoMayBeServed } from "@/lib/judge-access-policy";
import { ballotIdForRankedClip } from "@/lib/judge-queue";
import { judgeVideoDecision, openPairEntryIds, PRIVATE_NO_STORE } from "@/lib/judge-video";
import { refuseMinorVideo } from "@/lib/minor-video-refusal";
import { recordJudgeMinorAccess } from "@/lib/record-judge-access";
import { respondWithVideo } from "@/lib/judge-media";
import { bandNeedsGuardian, saoPauloToday } from "@/lib/age";
import { ACTIVE_CONSENT_SELECT, minorWithoutActiveConsent } from "@/lib/judgeable";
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
          user: {
            select: {
              accountStatus: true,
              signedUpMinor: true,
              publicOptIn: true,
              guardianConsents: ACTIVE_CONSENT_SELECT,
            },
          },
        },
      },
    },
  });
  if (!entry) return new Response("Not found", { status: 404, headers: PRIVATE_NO_STORE });
  // A minor's wave without an active guardian consent is not played for any judge, whatever the ballot.
  if (minorWithoutActiveConsent(entry.athlete, saoPauloToday())) {
    return new Response("Not found", { status: 404, headers: PRIVATE_NO_STORE });
  }
  const access = athleteAccess({
    birthDate: entry.athlete.birthDate,
    accountStatus: entry.athlete.user.accountStatus,
    signedUpMinor: entry.athlete.user.signedUpMinor,
    publicOptIn: entry.athlete.user.publicOptIn,
  });
  const minor = access.band != null && bandNeedsGuardian(access.band);
  const ballots = await prisma.ballot.findMany({
    where: { userId: session.user.id },
    select: { id: true, status: true, entryId: true, boardEntryIds: true, lo: true, hi: true },
  });
  const decision = judgeVideoDecision({ entryId, minor, ballots });
  const openPairs = ballots.filter((ballot) => ballot.status === "OPEN" && openPairEntryIds(ballot).includes(entryId));
  const asProbe = openPairs.find((ballot) => {
    const probe = probeInsertion({ lo: ballot.lo, hi: ballot.hi });
    return probe.kind === "probe" && ballot.boardEntryIds[probe.index] === entryId;
  });
  const asDrawn = openPairs.find((ballot) => ballot.entryId === entryId);
  const openId = asProbe?.id ?? asDrawn?.id ?? openPairs[0]?.id ?? null;
  const drawnHere = asDrawn?.id != null && asDrawn.id === openId;
  const rankBallotId = drawnHere
    ? null
    : await ballotIdForRankedClip(
        session.user.id,
        entryId,
        ballots.filter((ballot) => ballot.status === "OPEN").map((ballot) => ballot.id),
      );
  if (decision.status === 404 && !openId && !rankBallotId) {
    return new Response("Not found", { status: 404, headers: decision.headers });
  }
  const logMinor = minor && (decision.status === 200 || Boolean(rankBallotId) || Boolean(openId));
  if (logMinor && !minorVideoMayBeServed(judgeAccessSecret())) return refuseMinorVideo(request, entryId);
  if (logMinor) await recordJudgeMinorAccess(session.user.id, entryId);
  const jar = await cookies();
  const secret = watchSecret();
  const keep = await openBallotWatchKeep(session.user.id, jar);
  if (openId) {
    rememberWatch(jar, { userId: session.user.id, ballotId: openId, entryId, secret, keep });
  }
  if (rankBallotId && rankBallotId !== openId) {
    rememberWatch(jar, { userId: session.user.id, ballotId: rankBallotId, entryId, secret, keep });
  }
  return withPrivate(await respondWithVideo(entry.videoUrl, request, entry.id));
}
