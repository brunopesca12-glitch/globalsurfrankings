import { lightButton } from "@/components/light-ui";
import { signIn } from "@/lib/auth";
import { appleLoginEnabled, googleLoginEnabled } from "@/lib/oauth-providers";

/**
 * GD-86 items 5 and 6 (Bruno 13/12 12:17 and 15:03): extra sign-in buttons beside the e-mail and password form.
 * Each button renders only when its provider is on (lib/oauth-providers.ts). Without keys nothing renders, and the
 * sign-in page is exactly as before. A first sign-in with an e-mail that has no GSR account goes to sign-up, so the
 * date of birth, guardian and terms steps are not skipped (lib/oauth-signin.ts).
 */
export function OAuthButtons({
  callbackUrl = "",
  locale = "en",
  labels,
}: {
  callbackUrl?: string;
  locale?: "en" | "pt";
  labels?: { google?: string; apple?: string };
}) {
  const google = googleLoginEnabled();
  const apple = appleLoginEnabled();
  if (!google && !apple) return null;
  const redirectTo = callbackUrl || (locale === "pt" ? "/pt/judge" : "/judge");
  const label = {
    google: labels?.google ?? (locale === "pt" ? "Entrar com Google" : "Sign in with Google"),
    apple: labels?.apple ?? (locale === "pt" ? "Entrar com Apple" : "Sign in with Apple"),
  };
  const button = (provider: "google" | "apple") => (
    <form
      key={provider}
      action={async () => {
        "use server";
        await signIn(provider, { redirectTo });
      }}
    >
      <button type="submit" data-testid={"oauth-" + provider} className={lightButton + " w-full"}>
        {label[provider]}
      </button>
    </form>
  );
  return (
    <div className="mt-4 space-y-3" data-testid="oauth-buttons">
      {google ? button("google") : null}
      {apple ? button("apple") : null}
    </div>
  );
}
