import { cookies, headers } from "next/headers";
import { auth, signIn } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { bytesToBase64Url, passkeyOrigin, passkeyRpId, verifyRegistration } from "@/lib/passkey";
import { issuePasskeyLoginTicket } from "@/lib/passkey-ticket";

export async function POST(request: Request) {
  const body = (await request.json()) as { response?: Parameters<typeof verifyRegistration>[0]["response"] };
  if (!body.response) return Response.json({ error: "Missing passkey." }, { status: 400 });
  const jar = await cookies();
  const challenge = jar.get("gsr-passkey-challenge")?.value;
  const pending = jar.get("gsr-passkey-pending")?.value;
  if (!challenge || !pending) return Response.json({ error: "Passkey challenge expired." }, { status: 400 });
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const verified = await verifyRegistration({
    response: body.response,
    expectedChallenge: challenge,
    origin: passkeyOrigin(headerList.get("x-forwarded-proto"), host),
    rpId: passkeyRpId(host),
  });
  if (!verified.verified || !verified.registrationInfo) {
    return Response.json({ error: "Passkey could not be saved." }, { status: 400 });
  }
  const info = verified.registrationInfo;
  const credentialId = typeof info.credentialID === "string" ? info.credentialID : bytesToBase64Url(info.credentialID);
  const publicKey = Buffer.from(info.credentialPublicKey);
  const session = await auth();
  let userId = session?.user?.id ?? null;
  if (!userId) {
    const email = `passkey-${credentialId.slice(0, 24)}@passkey.gsr.surf`;
    const created = await prisma.user.create({
      data: {
        email,
        name: "Surfer",
        passwordHash: "",
        role: "ATHLETE",
        accountStatus: "ACTIVE",
      },
      select: { id: true },
    });
    userId = created.id;
  }
  await prisma.passkeyCredential.create({
    data: {
      userId,
      credentialId,
      publicKey,
      counter: info.counter,
    },
  });
  jar.delete("gsr-passkey-challenge");
  jar.delete("gsr-passkey-pending");
  if (!session?.user) {
    const ticket = await issuePasskeyLoginTicket(userId);
    await signIn("passkey", { ticket, redirect: false });
  }
  return Response.json({ ok: true, userId });
}
