import Link from "next/link";
import { ForgotPasswordForm, ResetPasswordForm } from "@/components/Forms";
import { lightCard, lightLink } from "@/components/light-ui";
import { copy } from "@/lib/i18n";
import { keepPtPath, type Locale } from "@/lib/locale-path";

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
