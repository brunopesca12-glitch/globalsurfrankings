import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/Forms";
import { lightCard, lightLink } from "@/components/light-ui";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { keepPtPath, type Locale } from "@/lib/locale-path";

export async function generateMetadata(): Promise<Metadata> {
  const t = copy(await getLocale());
  return { title: t.forgot };
}

export function ForgotPasswordScreen({ locale }: { locale: Locale }) {
  const t = copy(locale);
  return (
    <div className="mx-auto w-full max-w-md px-4 py-8 md:py-12">
      <div className={lightCard}>
        <h1 className="font-serif text-[40px] leading-[1.05] md:text-5xl">{t.forgot}</h1>
        <p className="mt-3 text-sm leading-relaxed">{t.forgotLead}</p>
        <div className="mt-6">
          <ForgotPasswordForm locale={locale} />
        </div>
        <p className="mt-4">
          <Link href={keepPtPath("/sign-in", locale)} className={lightLink}>
            {t.backToSignIn}
          </Link>
        </p>
      </div>
    </div>
  );
}

export default async function ForgotPasswordPage() {
  return <ForgotPasswordScreen locale={await getLocale()} />;
}
