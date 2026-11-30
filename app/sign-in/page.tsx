import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/Forms";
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
    <div className="mx-auto max-w-md px-5 py-12">
      <h1 className="font-serif text-5xl">{t.signIn}</h1>
      <p className="mt-3 text-sm text-ink/70">{t.signInLead}</p>
      <div className="mt-8">
        <LoginForm callbackUrl={callbackUrl} locale={locale} />
      </div>
      <p className="mt-6 text-sm">
        {t.noAccount}{" "}
        <Link href={`${prefix}/sign-up`} className="text-ocean">
          {t.signUp}
        </Link>
      </p>
    </div>
  );
}