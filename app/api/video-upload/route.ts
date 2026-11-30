import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { accountAgeGate, saoPauloToday } from "@/lib/age";
import { bigWaveDecision, modalityFromUpload } from "@/lib/big-wave";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { isoDate, PENDING_UPLOAD_MESSAGE } from "@/lib/minor-privacy";
import { UPLOAD_CONTENT_TYPES, maxUploadBytes } from "@/lib/upload-limit";
import { uploadTokenRefusal } from "@/lib/upload-token";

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
          select: {
            email: true,
            bannedAt: true,
            suspendedAt: true,
            accountStatus: true,
            birthDate: true,
            athlete: { select: { id: true, birthDate: true } },
          },
        });
        if (account?.accountStatus === "PENDING_GUARDIAN") throw new Error(PENDING_UPLOAD_MESSAGE);
        if (!account?.athlete) throw new Error("Finish your profile before you enter a wave.");
        const today = saoPauloToday();
        const locale = await getLocale();
        const refusal = uploadTokenRefusal({
          bannedAt: account.bannedAt,
          suspendedAt: account.suspendedAt,
          email: account.email,
          day: today,
          pathname,
        });
        const t = copy(locale);
        if (refusal === "banned") throw new Error(t.closed);
        if (refusal === "suspended") throw new Error("This account is suspended while a report is reviewed.");
        if (refusal === "type") throw new Error(t.badVideoType);
        if (refusal === "closed") throw new Error(t.decemberClosed);
        const birth = account.athlete.birthDate ?? account.birthDate;
        const ageGate = accountAgeGate({ birthIso: birth ? isoDate(birth) : "", todayIso: today });
        if (!ageGate.ok) throw new Error(ageGate.error);
        const modality = modalityFromUpload(pathname, clientPayload);
        const gate = bigWaveDecision({
          birthIso: birth ? isoDate(birth) : "",
          onIso: today,
          modality,
        });
        if (!gate.ok) throw new Error(gate.error);
        return {
          allowedContentTypes: [...UPLOAD_CONTENT_TYPES],
          maximumSizeInBytes: maxUploadBytes(),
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
