import type { Metadata } from "next";
import { OAuthButtons } from "@/components/OAuthButtons";
import { lightCard } from "@/components/light-ui";
import { safeCallback } from "@/lib/auth-redirect";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const query = await searchParams;
  const callbackUrl = query.callbackUrl ? safeCallback(query.callbackUrl, "/first-access") : "/first-access";
  const oauthError =
    query.error === "OAuthEmail" || query.error === "OAuthClosed" || query.error === "AdminPasskey" ? query.error : null;
  const locale = await getLocale();
  const pt = locale === "pt";

  return (
    <div className="mx-auto w-full max-w-md px-4 py-8 md:py-12">
      <div className={lightCard}>
        <h1 className="font-serif text-[40px] leading-[1.05] md:text-5xl">{pt ? "Entrar" : "Sign in"}</h1>
        <p className="mt-3 text-sm leading-relaxed">
          {pt
            ? "Entre só com Google, Apple ou Passkey. Não há senha da plataforma."
            : "Sign in only with Google, Apple, or a passkey. There is no platform password."}
        </p>
        {oauthError ? (
          <p className="mt-3 text-sm leading-relaxed text-red-700" role="alert" data-testid="oauth-error">
            {oauthError === "OAuthEmail"
              ? pt
                ? "O Google ou a Apple não confirmou o e-mail desta conta."
                : "Google or Apple did not confirm the e-mail of this account."
              : oauthError === "AdminPasskey"
                ? pt
                  ? "A conta de administração entra só com Passkey ou chave física."
                  : "The admin account signs in only with a passkey or a physical key."
                : pt
                  ? "Esta conta não pode entrar."
                  : "This account cannot sign in."}
          </p>
        ) : null}
        <OAuthButtons callbackUrl={callbackUrl} locale={pt ? "pt" : "en"} />
      </div>
    </div>
  );
}
