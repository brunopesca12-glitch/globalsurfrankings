import { lightButton } from "@/components/light-ui";
import { signIn } from "@/lib/auth";
import { appleLoginEnabled, googleLoginEnabled } from "@/lib/oauth-providers";
import { PasskeyButtons } from "@/components/AccessButtons";

/** Google, Apple, and Passkey. No platform password. */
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
  const redirectTo = callbackUrl || "/first-access";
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
      {!google && !apple ? (
        <p className="text-sm text-[#59636a]" data-testid="oauth-unconfigured">
          {locale === "pt"
            ? "Google e Apple aparecem quando as chaves do ambiente estão definidas. A Passkey continua disponível."
            : "Google and Apple appear when their environment keys are set. Passkey stays available."}
        </p>
      ) : null}
      <PasskeyButtons locale={locale} />
    </div>
  );
}
