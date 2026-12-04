import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/Forms";
import { lightCard, lightLink } from "@/components/light-ui";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import type { Locale } from "@/lib/locale-path";

export async function generateMetadata(): Promise<Metadata> {
  const t = copy(await getLocale());
  return { title: t.resetTitle };
}

export function ResetPasswordScreen({ locale, token }: { locale: Locale; token: string }) {
  const t = copy(locale);
  return (
    <div className="mx-auto w-full max-w-md px-4 py-8 md:py-12">
      <div className={lightCard}>
        <h1 className="font-serif text-[40px] leading-[1.05] md:text-5xl">{t.resetTitle}</h1>
        {token.length < 20 ? (
          <p className="mt-4 text-sm leading-relaxed">
            {t.resetMissing}{" "}
            <Link href="/forgot-password" className={lightLink}>
              {t.requestNewLink}
            </Link>
            .
          </p>
        ) : (
          <div className="mt-6">
            <ResetPasswordForm token={token} locale={locale} />
          </div>
        )}
      </div>
    </div>
  );
}

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const query = await searchParams;
  const token = query.token?.trim() ?? "";
  return <ResetPasswordScreen locale={await getLocale()} token={token} />;
}
