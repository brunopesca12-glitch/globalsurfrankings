import type { Metadata } from "next";
import Link from "next/link";
import { DraftTag } from "@/components/DraftTag";
import { RegisterForm } from "@/components/RegisterForm";
import { lightCard, lightLink } from "@/components/light-ui";
import { countryOptions } from "@/lib/countries";
import { copy, longDatePt } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { readMinimumAge } from "@/lib/min-age";
import { longDate, SEASON_ONE } from "@/lib/seasons";

export const metadata: Metadata = { title: "Sign up" };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams?: Promise<{ oauth?: string }>;
}) {
  const query = (await searchParams) ?? {};
  const fromOAuth = query.oauth === "google" || query.oauth === "apple";
  const minAge = readMinimumAge();
  const locale = await getLocale();
  const t = copy(locale);
  const when = locale === "pt" ? longDatePt(SEASON_ONE.ageAsOf) : longDate(SEASON_ONE.ageAsOf);
  const division = `${t.division} ${when}: ${t.divisionRest}`;
  const prefix = locale === "pt" ? "/pt" : "";
  return (
    <div className="mx-auto w-full max-w-lg px-4 py-8 md:py-12">
      <div className={lightCard}>
        <h1 className="font-serif text-[40px] leading-[1.05] md:text-5xl">{t.signUp}</h1>
        <p className="mt-3 text-sm leading-relaxed">
          {minAge === 18 ? `${t.signUpLead18} ${division}` : `${t.signUpLead13} ${division}`}
        </p>
        {/* GD-86 item 5: a first Google/Apple sign-in with no GSR account lands here to finish registration. */}
        {fromOAuth ? (
          <p className="mt-3 text-sm leading-relaxed" data-testid="oauth-complete-registration">
            {locale === "pt"
              ? "Sua conta Google ou Apple ainda não tem cadastro na GSR. Complete o cadastro abaixo, com data de nascimento, responsável (de 13 a 17 anos) e termos."
              : "Your Google or Apple account has no GSR registration yet. Complete the registration below, with your date of birth, a guardian (ages 13 to 17), and the terms."}{" "}
            <DraftTag />
          </p>
        ) : null}
        <div className="mt-6">
          <RegisterForm minAge={minAge} locale={locale} countries={countryOptions(locale)} />
        </div>
        <p className="mt-4 flex flex-wrap items-center gap-x-2 text-sm">
          <span>{t.already}</span>
          <Link href={`${prefix}/sign-in`} className={lightLink}>
            {t.signIn}
          </Link>
        </p>
      </div>
    </div>
  );
}
