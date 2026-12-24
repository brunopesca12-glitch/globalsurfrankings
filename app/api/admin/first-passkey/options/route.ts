import { cookies } from "next/headers";
import { peekAdminFirstPasskeyEnrollment } from "@/lib/admin-first-passkey";
import { adminFirstPasskeyRequestGate, enrollmentUnavailable } from "@/lib/admin-first-passkey-request";
import { prisma } from "@/lib/db";
import { passkeyOrigin, passkeyRpId, registrationOptions } from "@/lib/passkey";

/** Registration options bound to the admin named by the one-time token. */
export async function POST(request: Request) {
  const gate = await adminFirstPasskeyRequestGate();
  if (!gate.ok) return gate.response;
  const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
  const token = String(body?.token ?? "");
  const open = await peekAdminFirstPasskeyEnrollment(token);
  if (!open) return enrollmentUnavailable();

  const existing = await prisma.passkeyCredential.findMany({
    where: { userId: open.userId },
    select: { credentialId: true },
  });
  if (existing.length > 0) return enrollmentUnavailable();

  const rpId = passkeyRpId(gate.host);
  const options = await registrationOptions({
    rpId,
    userId: open.userId,
    userName: open.email,
    excludeIds: existing.map((row) => row.credentialId),
  });
  const jar = await cookies();
  jar.set("gsr-admin-enroll-challenge", options.challenge, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 300,
  });
  jar.set("gsr-admin-enroll-id", open.enrollmentId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 300,
  });
  return Response.json({ options, origin: passkeyOrigin(gate.headerList.get("x-forwarded-proto"), gate.host) });
}
