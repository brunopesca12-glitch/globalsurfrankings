import Apple from "next-auth/providers/apple";
import Google from "next-auth/providers/google";
import type { Provider } from "next-auth/providers";

/**
 * GD-86 items 5 and 6 (Bruno 13/12 12:17 and 15:03): Google and Apple as extra sign-in providers beside e-mail and
 * password. Both stay off until their keys exist, so staging without keys behaves exactly as before: no provider is
 * registered and no button is shown. No env var is created here; the code only reads names.
 *
 * Google is on when AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET are both set.
 * Apple is off by default: it is on only when AUTH_APPLE_ID and AUTH_APPLE_SECRET are both set AND
 * AUTH_APPLE_LOGIN_ENABLED is "true".
 */
type Env = Record<string, string | undefined>;

function set(value: string | undefined): boolean {
  return typeof value === "string" && value.trim() !== "";
}

export function googleLoginEnabled(env: Env = process.env): boolean {
  return set(env.AUTH_GOOGLE_ID) && set(env.AUTH_GOOGLE_SECRET);
}

export function appleLoginEnabled(env: Env = process.env): boolean {
  return (
    env.AUTH_APPLE_LOGIN_ENABLED?.trim().toLowerCase() === "true" &&
    set(env.AUTH_APPLE_ID) &&
    set(env.AUTH_APPLE_SECRET)
  );
}

export function oauthProviders(env: Env = process.env): Provider[] {
  const providers: Provider[] = [];
  if (googleLoginEnabled(env)) {
    providers.push(Google({ clientId: env.AUTH_GOOGLE_ID, clientSecret: env.AUTH_GOOGLE_SECRET }));
  }
  if (appleLoginEnabled(env)) {
    providers.push(Apple({ clientId: env.AUTH_APPLE_ID, clientSecret: env.AUTH_APPLE_SECRET }));
  }
  return providers;
}

export const OAUTH_PROVIDER_IDS = ["google", "apple"] as const;
export type OAuthProviderId = (typeof OAUTH_PROVIDER_IDS)[number];

export function isOAuthProvider(id: string | undefined | null): id is OAuthProviderId {
  return id === "google" || id === "apple";
}

/**
 * Apple answers with a cross-site POST (response_mode=form_post). A SameSite=Lax cookie is not sent on that POST, so
 * the state, nonce and callback cookies use SameSite=None; Secure. Applied only while Apple is on.
 */
export const APPLE_FORM_POST_COOKIES = {
  state: {
    name: "__Secure-authjs.state",
    options: { httpOnly: true, sameSite: "none", secure: true, path: "/", maxAge: 60 * 15 },
  },
  nonce: {
    name: "__Secure-authjs.nonce",
    options: { httpOnly: true, sameSite: "none", secure: true, path: "/" },
  },
  callbackUrl: {
    name: "__Secure-authjs.callback-url",
    options: { httpOnly: true, sameSite: "none", secure: true, path: "/" },
  },
} as const;
