import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "@/components/RegisterForm";
import { countryOptions } from "@/lib/countries";
import { copy, longDatePt } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { readMinimumAge } from "@/lib/min-age";
import { longDate, SEASON_ONE } from "@/lib/seasons";

export const metadata: Metadata = { title: "Sign up" };

export default async function RegisterPage() {
  const minAge = readMinimumAge();
  const locale = await getLocale();
  const t = copy(locale);
  const when = locale === "pt" ? longDatePt(SEASON_ONE.ageAsOf) : longDate(SEASON_ONE.ageAsOf);
  const division = `${t.division} ${when}: ${t.divisionRest}`;
  const prefix = locale === "pt" ? "/pt" : "";
  return (
    <div className="mx-auto max-w-lg px-5 py-12">
      <h1 className="font-serif text-5xl">{t.signUp}</h1>
      <p className="mt-3 text-ink/75">
        {minAge === 18 ? `${t.signUpLead18} ${division}` : `${t.signUpLead13} ${division}`}
      </p>
      <div className="mt-8">
        <RegisterForm minAge={minAge} locale={locale} countries={countryOptions(locale)} />
      </div>
      <p className="mt-6 text-sm">
        {t.already}{" "}
        <Link href={`${prefix}/sign-in`} className="text-ocean">
          {t.signIn}
        </Link>
      </p>
    </div>
  );
}
