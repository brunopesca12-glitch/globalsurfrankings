import { cookies } from "next/headers";
import { attachFirstAdminPasskey } from "@/lib/admin-first-passkey";
import { adminFirstPasskeyRequestGate, enrollmentUnavailable } from "@/lib/admin-first-passkey-request";
import { bytesToBase64Url, passkeyOrigin, passkeyRpId, verifyRegistration } from "@/lib/passkey";

/**
 * Save the first admin passkey after the WebAuthn ceremony is verified.
 * Does not sign in, does not set amr=passkey, and does not open admin pages.
 */
export async function POST(request: Request) {
  const gate = await adminFirstPasskeyRequestGate();
  if (!gate.ok) return gate.response;
  const body = (await request.json().catch(() => null)) as {
    token?: unknown;
    response?: Parameters<typeof verifyRegistration>[0]["response"];
  } | null;
  if (!body?.response) return Response.json({ error: "Missing passkey." }, { status: 400 });

  const jar = await cookies();
  const challenge = jar.get("gsr-admin-enroll-challenge")?.value;
  const enrollmentId = jar.get("gsr-admin-enroll-id")?.value;
  if (!challenge || !enrollmentId) return enrollmentUnavailable();

  const verified = await verifyRegistration({
    response: body.response,
    expectedChallenge: challenge,
    origin: passkeyOrigin(gate.headerList.get("x-forwarded-proto"), gate.host),
    rpId: passkeyRpId(gate.host),
  });
  if (!verified.verified || !verified.registrationInfo) {
    return Response.json({ error: "Passkey could not be saved." }, { status: 400 });
  }

  const info = verified.registrationInfo;
  const credentialId = typeof info.credentialID === "string" ? info.credentialID : bytesToBase64Url(info.credentialID);
  const attached = await attachFirstAdminPasskey({
    token: String(body.token ?? ""),
    enrollmentId,
    credentialId,
    publicKey: new Uint8Array(info.credentialPublicKey),
    counter: info.counter,
  });
  jar.delete("gsr-admin-enroll-challenge");
  jar.delete("gsr-admin-enroll-id");
  if (!attached.ok) return enrollmentUnavailable();
  return Response.json({ ok: true });
}
