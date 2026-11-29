import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { meetsMinimumAge, saoPauloToday } from "@/lib/age";
import { readMinimumAge, underageMessage } from "@/lib/min-age";
import { bigWaveDecision, modalityFromUpload } from "@/lib/big-wave";
import { prisma } from "@/lib/db";
import { isoDate, PENDING_UPLOAD_MESSAGE } from "@/lib/minor-privacy";
import { MAX_VIDEO_BYTES } from "@/lib/video-bytes";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request): Promise<NextResponse> {
  const signature = request.headers.get("x-vercel-signature");
  const body = (await request.json()) as HandleUploadBody;
  // A callback signature skips the visitor gate. Only the finished-upload callback may use that path.
  if (signature && body.type !== "blob.upload-completed") {
    return NextResponse.json({ error: "Sign in to upload a wave." }, { status: 401 });
  }
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const session = await auth();
        if (!session?.user) throw new Error("Sign in to upload a wave.");
        const account = await prisma.user.findUnique({
          where: { id: session.user.id },
          select: { accountStatus: true, birthDate: true, athlete: { select: { id: true, birthDate: true } } },
        });
        if (account?.accountStatus === "PENDING_GUARDIAN") throw new Error(PENDING_UPLOAD_MESSAGE);
        if (!account?.athlete) throw new Error("Finish your profile before you enter a wave.");
        const birth = account.athlete.birthDate ?? account.birthDate;
        const minAge = readMinimumAge();
        const today = saoPauloToday();
        if (!birth || !meetsMinimumAge(isoDate(birth), today, minAge)) throw new Error(underageMessage(minAge));
        const modality = modalityFromUpload(pathname, clientPayload);
        const gate = bigWaveDecision({
          birthIso: birth ? isoDate(birth) : "",
          onIso: today,
          modality,
        });
        if (!gate.ok) throw new Error(gate.error);
        if (!/\.(mp4|webm|mov|m4v|ogg)$/i.test(pathname)) throw new Error("Use an MP4, WebM, or MOV file.");
        return {
          allowedContentTypes: [
            "video/mp4",
            "video/webm",
            "video/quicktime",
            "video/ogg",
            "application/octet-stream",
          ],
          maximumSizeInBytes: MAX_VIDEO_BYTES,
          addRandomSuffix: true,
          tokenPayload: session.user.id,
        };
      },
      onUploadCompleted: async () => undefined,
    });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The upload did not finish.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
