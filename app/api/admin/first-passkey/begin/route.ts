import { peekAdminFirstPasskeyEnrollment } from "@/lib/admin-first-passkey";
import { adminFirstPasskeyRequestGate, enrollmentUnavailable } from "@/lib/admin-first-passkey-request";

/** Check a one-time token. Does not open a session and does not consume the token. */
export async function POST(request: Request) {
  const gate = await adminFirstPasskeyRequestGate();
  if (!gate.ok) return gate.response;
  const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
  const token = String(body?.token ?? "");
  const open = await peekAdminFirstPasskeyEnrollment(token);
  if (!open) return enrollmentUnavailable();
  return Response.json({ ok: true });
}
