import { isUserCurrentlyBanned } from "@/lib/ban";
import { isOAuthProvider, type OAuthProviderId } from "@/lib/oauth-providers";
import type { Locale } from "@/lib/locale-path";

/**
 * GD-86 item 5 (Bruno 13/12 12:17): "Menores de 18 continuam com a autorização do responsável."
 * A Google or Apple sign-in never creates an account. The provider only proves the e-mail address:
 * - the e-mail belongs to an existing GSR account that is not banned: that account is signed in, and the usual
 *   destination applies (a PENDING_GUARDIAN account lands on /guardian, as with the password login);
 * - no account has that e-mail: no session is opened; the browser goes to the existing sign-up form
 *   (/sign-up or /pt/sign-up), which asks for date of birth, the guardian's e-mail for ages 13 to 17, and the terms.
 * The provider's e-mail must be verified.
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
  | { kind: "register"; redirectTo: string }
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
  // Apple sends email_verified as a boolean or as the string "true". Google sends a boolean.
  const ok = verified === true || verified === "true";
  return ok ? email : null;
}

export function signUpPath(locale: Locale, provider: OAuthProviderId): string {
  return (locale === "pt" ? "/pt/sign-up" : "/sign-up") + "?oauth=" + provider;
}

export function decideOAuthSignIn(input: {
  provider: OAuthProviderId;
  email: string | null;
  account: OAuthAccount;
  locale: Locale;
}): OAuthDecision {
  const signIn = input.locale === "pt" ? "/pt/sign-in" : "/sign-in";
  if (!input.email) return { kind: "deny", redirectTo: signIn + "?error=OAuthEmail" };
  if (!input.account) return { kind: "register", redirectTo: signUpPath(input.locale, input.provider) };
  if (isUserCurrentlyBanned(input.account)) return { kind: "deny", redirectTo: signIn + "?error=OAuthClosed" };
  return { kind: "signin", userId: input.account.id, role: input.account.role === "ADMIN" ? "ADMIN" : "ATHLETE" };
}

export { isOAuthProvider };
