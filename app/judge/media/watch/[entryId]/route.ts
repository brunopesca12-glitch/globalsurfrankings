import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { judgeAccessSecret, minorVideoMayBeServed } from "@/lib/judge-access-policy";
import { judgeVideoDecision, PRIVATE_NO_STORE } from "@/lib/judge-video";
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
    select: { status: true, entryId: true, boardEntryIds: true, lo: true, hi: true },
  });
  const decision = judgeVideoDecision({ entryId, minor, ballots });
  if (decision.log && !minorVideoMayBeServed(judgeAccessSecret())) return refuseMinorVideo(request, entryId);
  if (decision.status === 404) return new Response("Not found", { status: 404, headers: decision.headers });
  if (decision.log) await recordJudgeMinorAccess(session.user.id, entryId);
  return withPrivate(await respondWithVideo(entry.videoUrl, request, entry.id));
}
