import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { rememberWatch, watchSecret } from "@/lib/judge-watch";
import { probeInsertion } from "@/lib/binary-insertion";
import { prisma } from "@/lib/db";
import { judgeAccessSecret, minorVideoMayBeServed } from "@/lib/judge-access-policy";
import { judgeVideoDecision, PRIVATE_NO_STORE } from "@/lib/judge-video";
import { refuseMinorVideo } from "@/lib/minor-video-refusal";
import { recordJudgeMinorAccess } from "@/lib/record-judge-access";
import { respondWithVideo } from "@/lib/judge-media";
import { bandNeedsGuardian } from "@/lib/age";
import { athleteAccess } from "@/lib/minor-privacy";
import { timed, type PhaseLog } from "@/lib/phase-log";

type Params = { params: Promise<{ ballotId: string; side: string }> };

export async function GET(request: Request, context: Params) {
  return timed("judge/media/side", (log) => serveSide(request, context, log));
}

async function serveSide(request: Request, { params }: Params, log: PhaseLog) {
  const session = await auth();
  log.mark("auth");
  if (!session?.user) return new Response("Not found", { status: 404 });
  const { ballotId, side } = await params;
  if (side !== "drawn" && side !== "board") return new Response("Not found", { status: 404 });

  const ballot = await prisma.ballot.findFirst({
    where: { id: ballotId, userId: session.user.id },
    select: {
      status: true,
      entryId: true,
      lo: true,
      hi: true,
      boardEntryIds: true,
      entry: {
        select: {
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
  log.mark("ballot");
  if (!ballot) return new Response("Not found", { status: 404, headers: PRIVATE_NO_STORE });
  let videoUrl = ballot.entry.videoUrl;
  let watchedId = ballot.entryId;
  let subject = ballot.entry.athlete;
  if (side === "board") {
    const probe = probeInsertion({ lo: ballot.lo, hi: ballot.hi });
    if (probe.kind !== "probe") return new Response("Not found", { status: 404, headers: PRIVATE_NO_STORE });
    const probeEntryId = ballot.boardEntryIds[probe.index];
    if (!probeEntryId) return new Response("Not found", { status: 404, headers: PRIVATE_NO_STORE });
    const probeEntry = await prisma.entry.findUnique({
      where: { id: probeEntryId },
      select: {
        videoUrl: true,
        athlete: {
          select: {
            birthDate: true,
            user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
          },
        },
      },
    });
    if (!probeEntry) return new Response("Not found", { status: 404, headers: PRIVATE_NO_STORE });
    videoUrl = probeEntry.videoUrl;
    watchedId = probeEntryId;
    subject = probeEntry.athlete;
  }
  const access = athleteAccess({
    birthDate: subject.birthDate,
    accountStatus: subject.user.accountStatus,
    signedUpMinor: subject.user.signedUpMinor,
    publicOptIn: subject.user.publicOptIn,
  });
  const decision = judgeVideoDecision({
    entryId: watchedId,
    minor: access.band != null && bandNeedsGuardian(access.band),
    ballots: [ballot],
  });
  if (decision.log && !minorVideoMayBeServed(judgeAccessSecret())) return refuseMinorVideo(request, watchedId);
  if (decision.status === 404) return new Response("Not found", { status: 404, headers: decision.headers });
  if (decision.log) await recordJudgeMinorAccess(session.user.id, watchedId);
  log.mark("decision");
  const jar = await cookies();
  rememberWatch(jar, {
    userId: session.user.id,
    ballotId,
    entryId: watchedId,
    secret: watchSecret(),
  });
  const served = await respondWithVideo(videoUrl, request, `${ballotId}:${side}`);
  log.mark("video");
  log.outcome(String(served.status));
  const headers = new Headers(served.headers);
  for (const [key, value] of Object.entries(decision.headers)) headers.set(key, value);
  return new Response(served.body, { status: served.status, statusText: served.statusText, headers });
}
