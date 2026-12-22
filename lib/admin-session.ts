import { auth } from "@/lib/auth";
import { adminSignedInWithPasskey } from "@/lib/admin-passkey";

/** The signed-in admin, only when the session was opened with a passkey. */
export async function requireAdminPasskey() {
  const session = await auth();
  if (!adminSignedInWithPasskey(session)) return null;
  return session;
}
