import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FirstAccessForm } from "@/components/FirstAccessForm";
import { lightCard } from "@/components/light-ui";
import { auth } from "@/lib/auth";
import { countryOptions } from "@/lib/countries";
import { needsFirstAccess } from "@/lib/first-access";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = { title: "First access" };

export default async function FirstAccessPage() {
  const session = await auth();
  if (!session?.user?.id) redirect((await getLocale()) === "pt" ? "/pt/sign-in" : "/sign-in");
  if (!(await needsFirstAccess(session.user.id))) redirect((await getLocale()) === "pt" ? "/pt" : "/");
  const locale = await getLocale();
  const pt = locale === "pt";
  return (
    <div className="mx-auto w-full max-w-lg px-4 py-8 md:py-12">
      <div className={lightCard}>
        <h1 className="font-serif text-[40px] leading-[1.05] md:text-5xl">{pt ? "Primeiro acesso" : "First access"}</h1>
        <p className="mt-3 text-sm leading-relaxed">
          {pt
            ? "Informe a data de nascimento e o seu pico. A data fica criptografada e nunca é exibida."
            : "Give your date of birth and your spot. The date is encrypted and never displayed."}
        </p>
        <FirstAccessForm locale={pt ? "pt" : "en"} countries={countryOptions(pt ? "pt" : "en")} email={session.user.email ?? ""} />
      </div>
    </div>
  );
}
