import { cookies, headers } from "next/headers";
import { signIn } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { passkeyOrigin, passkeyRpId, verifyAuthentication } from "@/lib/passkey";
import { issuePasskeyLoginTicket } from "@/lib/passkey-ticket";

export async function POST(request: Request) {
  const body = (await request.json()) as { response?: Parameters<typeof verifyAuthentication>[0]["response"] };
  if (!body.response) return Response.json({ error: "Missing passkey." }, { status: 400 });
  const jar = await cookies();
  const challenge = jar.get("gsr-passkey-challenge")?.value;
  if (!challenge) return Response.json({ error: "Passkey challenge expired." }, { status: 400 });
  const stored = await prisma.passkeyCredential.findUnique({
    where: { credentialId: body.response.id },
    include: { user: { select: { id: true, role: true, bannedAt: true, bannedUntil: true } } },
  });
  if (!stored) return Response.json({ error: "This passkey is not registered." }, { status: 400 });
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const verified = await verifyAuthentication({
    response: body.response,
    expectedChallenge: challenge,
    origin: passkeyOrigin(headerList.get("x-forwarded-proto"), host),
    rpId: passkeyRpId(host),
    publicKey: new Uint8Array(stored.publicKey),
    counter: stored.counter,
    credentialId: stored.credentialId,
  });
  if (!verified.verified) return Response.json({ error: "Passkey could not be checked." }, { status: 400 });
  await prisma.passkeyCredential.update({
    where: { id: stored.id },
    data: { counter: verified.authenticationInfo.newCounter },
  });
  jar.delete("gsr-passkey-challenge");
  const ticket = await issuePasskeyLoginTicket(stored.userId);
  await signIn("passkey", { ticket, redirect: false });
  return Response.json({ ok: true, role: stored.user.role });
}
