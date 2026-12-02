import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/Forms";
import { lightCard, lightLink } from "@/components/light-ui";
import { safeCallback } from "@/lib/auth-redirect";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const query = await searchParams;
  const callbackUrl = query.callbackUrl ? safeCallback(query.callbackUrl, "") : "";
  const locale = await getLocale();
  const t = copy(locale);
  const prefix = locale === "pt" ? "/pt" : "";

  return (
    <div className="mx-auto w-full max-w-md px-4 py-8 md:py-12">
      <div className={lightCard}>
        <h1 className="font-serif text-[40px] leading-[1.05] md:text-5xl">{t.signIn}</h1>
        <p className="mt-3 text-sm leading-relaxed">{t.signInLead}</p>
        <div className="mt-6">
          <LoginForm callbackUrl={callbackUrl} locale={locale} />
        </div>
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