import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { rememberWatch, watchSecret } from "@/lib/judge-watch";
import { prisma } from "@/lib/db";
import { judgeAccessSecret, minorVideoMayBeServed } from "@/lib/judge-access-policy";
import { judgeVideoDecision, PRIVATE_NO_STORE } from "@/lib/judge-video";
import { refuseMinorVideo } from "@/lib/minor-video-refusal";
import { recordJudgeMinorAccess } from "@/lib/record-judge-access";
import { respondWithVideo } from "@/lib/judge-media";
import { bandNeedsGuardian, saoPauloToday } from "@/lib/age";
import { ACTIVE_CONSENT_SELECT, minorWithoutActiveConsent } from "@/lib/judgeable";
import { athleteAccess } from "@/lib/minor-privacy";

export async function GET(request: Request, { params }: { params: Promise<{ entryId: string }> }) {
  const session = await auth();
  if (!session?.user) return new Response("Not found", { status: 404 });
  const { entryId } = await params;
  const ballot = await prisma.ballot.findFirst({
    where: { userId: session.user.id, entryId },
    select: {
      id: true,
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
      },
    },
  });
  if (!ballot) return new Response("Not found", { status: 404, headers: PRIVATE_NO_STORE });
  if (minorWithoutActiveConsent(ballot.entry.athlete, saoPauloToday())) {
    return new Response("Not found", { status: 404, headers: PRIVATE_NO_STORE });
  }
  const access = athleteAccess({
    birthDate: ballot.entry.athlete.birthDate,
    accountStatus: ballot.entry.athlete.user.accountStatus,
    signedUpMinor: ballot.entry.athlete.user.signedUpMinor,
    publicOptIn: ballot.entry.athlete.user.publicOptIn,
  });
  const decision = judgeVideoDecision({
    entryId,
    minor: access.band != null && bandNeedsGuardian(access.band),
    ballots: [ballot],
  });
  if (decision.log && !minorVideoMayBeServed(judgeAccessSecret())) return refuseMinorVideo(request, entryId);
  if (decision.status === 404) return new Response("Not found", { status: 404, headers: decision.headers });
  if (decision.log) await recordJudgeMinorAccess(session.user.id, entryId);
  const jar = await cookies();
  rememberWatch(jar, {
    userId: session.user.id,
    ballotId: ballot.id,
    entryId,
    secret: watchSecret(),
  });
  const served = await respondWithVideo(ballot.entry.videoUrl, request, entryId);
  const headers = new Headers(served.headers);
  for (const [key, value] of Object.entries(decision.headers)) headers.set(key, value);
  return new Response(served.body, { status: served.status, statusText: served.statusText, headers });
}
