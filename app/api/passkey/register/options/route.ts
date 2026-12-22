import { cookies, headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { passkeyOrigin, passkeyRpId, registrationOptions } from "@/lib/passkey";
import { clientIpFromHeaders, takeRateLimit } from "@/lib/rate-limit";

export async function POST() {
  const headerList = await headers();
  const limited = await takeRateLimit("passkey", clientIpFromHeaders(headerList));
  if (!limited.ok) return Response.json({ error: "Too many attempts." }, { status: 429 });
  const session = await auth();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const rpId = passkeyRpId(host);
  const userId = session?.user?.id ?? `pending-${crypto.randomUUID()}`;
  const existing = session?.user?.id
    ? await prisma.passkeyCredential.findMany({ where: { userId: session.user.id }, select: { credentialId: true } })
    : [];
  const options = await registrationOptions({
    rpId,
    userId,
    userName: session?.user?.email ?? "new-surfer",
    excludeIds: existing.map((row) => row.credentialId),
  });
  const jar = await cookies();
  jar.set("gsr-passkey-challenge", options.challenge, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 300 });
  jar.set("gsr-passkey-pending", userId, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 300 });
  return Response.json({ options, origin: passkeyOrigin(headerList.get("x-forwarded-proto"), host) });
}
