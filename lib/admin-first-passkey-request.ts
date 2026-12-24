import { headers } from "next/headers";
import { adminFirstPasskeyEnrollmentAllowed } from "@/lib/admin-first-passkey";
import { clientIpFromHeaders, takeRateLimit } from "@/lib/rate-limit";

export async function adminFirstPasskeyRequestGate(): Promise<
  | { ok: true; headerList: Headers; host: string | null }
  | { ok: false; response: Response }
> {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  if (!adminFirstPasskeyEnrollmentAllowed({ vercelEnv: process.env.VERCEL_ENV, host })) {
    return { ok: false, response: Response.json({ error: "Not found." }, { status: 404 }) };
  }
  const limited = await takeRateLimit("admin-first-passkey", clientIpFromHeaders(headerList));
  if (!limited.ok) return { ok: false, response: Response.json({ error: "Too many attempts." }, { status: 429 }) };
  return { ok: true, headerList, host };
}

export function enrollmentUnavailable(): Response {
  return Response.json({ error: "Enrollment is not available." }, { status: 400 });
}
