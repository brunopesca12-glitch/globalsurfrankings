import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/Forms";
import { DraftTag } from "@/components/DraftTag";
import { OAuthButtons } from "@/components/OAuthButtons";
import { lightCard, lightLink } from "@/components/light-ui";
import { safeCallback } from "@/lib/auth-redirect";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const query = await searchParams;
  const callbackUrl = query.callbackUrl ? safeCallback(query.callbackUrl, "") : "";
  // GD-86 items 5-6: a Google/Apple sign-in that was refused (lib/oauth-signin.ts) says why instead of failing silently.
  const oauthError = query.error === "OAuthEmail" || query.error === "OAuthClosed" ? query.error : null;
  const locale = await getLocale();
  const t = copy(locale);
  const prefix = locale === "pt" ? "/pt" : "";

  return (
    <div className="mx-auto w-full max-w-md px-4 py-8 md:py-12">
      <div className={lightCard}>
        <h1 className="font-serif text-[40px] leading-[1.05] md:text-5xl">{t.signIn}</h1>
        <p className="mt-3 text-sm leading-relaxed">{t.signInLead}</p>
        {oauthError ? (
          <p className="mt-3 text-sm leading-relaxed text-red-700" role="alert" data-testid="oauth-error">
            {oauthError === "OAuthEmail"
              ? locale === "pt"
                ? "O Google ou a Apple não confirmou o e-mail desta conta, então não foi possível entrar por ali. Entre com e-mail e senha."
                : "Google or Apple did not confirm the e-mail of this account, so signing in that way was not possible. Sign in with e-mail and password."
              : locale === "pt"
                ? "Esta conta não pode entrar. Se você recebeu uma penalidade, veja a página da sua conta."
                : "This account cannot sign in. If you received a penalty, see your account page."}{" "}
            <DraftTag locale={locale} />
          </p>
        ) : null}
        <div className="mt-6">
          <LoginForm callbackUrl={callbackUrl} locale={locale} />
        </div>
        {/* GD-86 items 5-6: renders nothing unless the Google or Apple keys (and, for Apple, its flag) are set. */}
        <OAuthButtons callbackUrl={callbackUrl} locale={locale === "pt" ? "pt" : "en"} />
        <p className="mt-4 flex flex-wrap items-center gap-x-2 text-sm">
          <span>{t.noAccount}</span>
          <Link href={`${prefix}/sign-up`} className={lightLink}>
            {t.signUp}
          </Link>
        </p>
      </div>
    </div>
  );
}