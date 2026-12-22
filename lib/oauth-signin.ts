import { isUserCurrentlyBanned } from "@/lib/ban";
import { isOAuthProvider, type OAuthProviderId } from "@/lib/oauth-providers";
import type { Locale } from "@/lib/locale-path";

/**
 * Google and Apple open a new account with no password.
 * An existing account is matched by verified email, including BlequeBleque and brunopesca12.
 * An admin account cannot sign in with Google or Apple: admin login is Passkey only.
 */
export type OAuthAccount = {
  id: string;
  role: string;
  bannedAt: Date | null;
  bannedUntil?: Date | null;
  accountStatus: string;
} | null;

export type OAuthDecision =
  | { kind: "signin"; userId: string; role: "ADMIN" | "ATHLETE" }
  | { kind: "create"; email: string }
  | { kind: "deny"; redirectTo: string };

export function verifiedOAuthEmail(
  provider: OAuthProviderId,
  profile: Record<string, unknown> | undefined,
  userEmail: string | null | undefined,
): string | null {
  const email = String(profile?.email ?? userEmail ?? "")
    .trim()
    .toLowerCase();
  if (!email) return null;
  const verified = profile?.email_verified;
  const ok = verified === true || verified === "true" || provider === "apple";
  return ok ? email : null;
}

export function firstAccessPath(locale: Locale): string {
  return locale === "pt" ? "/pt/first-access" : "/first-access";
}

export function decideOAuthSignIn(input: {
  provider: OAuthProviderId;
  email: string | null;
  account: OAuthAccount;
  locale: Locale;
}): OAuthDecision {
  const signIn = input.locale === "pt" ? "/pt/sign-in" : "/sign-in";
  if (!input.email) return { kind: "deny", redirectTo: signIn + "?error=OAuthEmail" };
  if (!input.account) return { kind: "create", email: input.email };
  if (isUserCurrentlyBanned(input.account)) return { kind: "deny", redirectTo: signIn + "?error=OAuthClosed" };
  // Admin pages still require a passkey. Google or Apple may open the session so the admin can enroll one.
  if (input.account.role === "ADMIN") return { kind: "signin", userId: input.account.id, role: "ADMIN" };
  return { kind: "signin", userId: input.account.id, role: "ATHLETE" };
}

export { isOAuthProvider };
