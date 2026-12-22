/** Admin pages and actions open only after a passkey or physical-key sign-in. */
export function adminSignedInWithPasskey(session: { user?: { role?: string; amr?: string } } | null): boolean {
  return session?.user?.role === "ADMIN" && session.user.amr === "passkey";
}
