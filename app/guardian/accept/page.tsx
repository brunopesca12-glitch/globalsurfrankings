import type { Metadata } from "next";
import Link from "next/link";
import { acceptGuardianConsent, guardianAcceptLinkOpen } from "@/app/actions/guardian";
import { consentStatements, guardianConsentBundle } from "@/lib/guardian";
import { copy } from "@/lib/i18n";
import { TERMS_VERSION } from "@/lib/legal";
import { guardianPageLocale } from "@/lib/locale";

export const metadata: Metadata = { title: "Guardian acceptance", robots: { index: false, follow: false } };

export default async function GuardianAcceptPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string; done?: string }>;
}) {
  const query = await searchParams;
  const locale = await guardianPageLocale();
  const t = copy(locale);
  if (query.done === "1") {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="font-serif text-5xl">{t.guardianAcceptedTitle}</h1>
        <p className="mt-4 text-ink/80">{t.guardianAcceptedBody}</p>
      </div>
    );
  }
  const token = query.token ?? "";
  if (!(await guardianAcceptLinkOpen(token))) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <p className="text-xs uppercase tracking-[0.22em] text-gold">{t.guardianKicker}</p>
        <h1 className="mt-2 font-serif text-5xl">{t.guardianAcceptTitle}</h1>
        <p className="mt-4 text-sm text-stamp">{t.guardianInvalidLink}</p>
      </div>
    );
  }
  const bundle = guardianConsentBundle(locale);
  const statements = consentStatements(locale);
  const termsHref = locale === "pt" ? "/pt/terms" : "/terms";
  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">{t.guardianKicker}</p>
      <h1 className="mt-2 font-serif text-5xl">{t.guardianAcceptTitle}</h1>
      <p className="mt-4 text-ink/80">
        {t.guardianAcceptBody} {t.termsVersionLabel} {TERMS_VERSION}.
      </p>
      {query.error === "terms" ? <p className="mt-4 text-sm text-stamp">{t.guardianTermsError}</p> : null}
      {query.error === "invalid" ? <p className="mt-4 text-sm text-stamp">{t.guardianInvalidLink}</p> : null}
      {query.error === "consent-text" ? <p className="mt-4 text-sm text-stamp">{t.guardianConsentTextError}</p> : null}
      {query.error === "guardian" || query.error === "consent" ? (
        <p className="mt-4 text-sm text-stamp">{t.guardianFillError}</p>
      ) : null}
      <form action={acceptGuardianConsent} className="mt-8 space-y-4">
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="consentLocale" value={bundle.locale} />
        <input type="hidden" name="consentVersion" value={bundle.version} />
        <input type="hidden" name="consentText" value={bundle.text} />
        <input type="hidden" name="consentHash" value={bundle.hash} />
        <label className="block text-sm">
          {t.yourName}
          <input className="mt-1 w-full border border-line bg-white px-3 py-2" name="guardianName" required minLength={2} />
        </label>
        <label className="block text-sm">
          {t.relationship}
          <select className="mt-1 w-full border border-line bg-white px-3 py-2" name="relationship" required defaultValue="">
            <option value="" disabled>
              {t.choose}
            </option>
            <option value="parent">{t.parent}</option>
            <option value="guardian">{t.legalGuardian}</option>
          </select>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input className="mt-1" type="checkbox" name="adult" value="on" required />
          <span>{statements.authority}</span>
        </label>
        {(["account", "judges", "license", "closed", "record"] as const).map((key) => (
          <label key={key} className="flex items-start gap-2 border border-line bg-white px-3 py-3 text-sm">
            <input className="mt-1" type="checkbox" name={key} value="on" required />
            <span>{statements[key]}</span>
          </label>
        ))}
        <label className="flex items-start gap-2 text-sm">
          <input className="mt-1" type="checkbox" name="terms" required />
          <span>
            {locale === "pt" ? (
              <>
                Sou o responsável e aceito os{" "}
                <Link href={termsHref} className="text-ocean">
                  Termos de uso
                </Link>{" "}
                por esta conta. Essa marcação é separada das declarações acima.
              </>
            ) : (
              <>
                I am the guardian, and I accept the{" "}
                <Link href={termsHref} className="text-ocean">
                  Terms of Use
                </Link>{" "}
                for this account. That tick is separate from the statements above.
              </>
            )}
          </span>
        </label>
        <button className="bg-ocean px-4 py-2 text-paper" type="submit">
          {t.accept}
        </button>
      </form>
    </div>
  );
}
