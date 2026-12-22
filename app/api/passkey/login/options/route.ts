import { cookies, headers } from "next/headers";
import { authenticationOptions, passkeyRpId } from "@/lib/passkey";
import { clientIpFromHeaders, takeRateLimit } from "@/lib/rate-limit";

export async function POST() {
  const headerList = await headers();
  const limited = await takeRateLimit("passkey", clientIpFromHeaders(headerList));
  if (!limited.ok) return Response.json({ error: "Too many attempts." }, { status: 429 });
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const options = await authenticationOptions({ rpId: passkeyRpId(host) });
  const jar = await cookies();
  jar.set("gsr-passkey-challenge", options.challenge, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 300 });
  return Response.json({ options });
}
