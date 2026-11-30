import Link from "next/link";
import { headers } from "next/headers";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { siteGateResponse } from "@/lib/site-gate";

export default async function NotFound() {
  const denied = siteGateResponse((await headers()).get("authorization"));
  if (denied) return "Authentication required.";
  const locale = await getLocale();
  const t = copy(locale);
  return (
    <div className="mx-auto max-w-xl px-5 py-20">
      <h1 className="font-serif text-5xl">{t.missingTitle}</h1>
      <p className="mt-4 text-ink/75">{t.missingBody}</p>
      <Link href={locale === "pt" ? "/pt" : "/"} className="mt-6 inline-block text-ocean">
        {t.missingBack}
      </Link>
    </div>
  );
}
