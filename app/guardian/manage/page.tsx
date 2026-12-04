import type { Metadata } from "next";
import { deleteByGuardianManage, guardianManageLicense, renewGuardianVideoLicense, revokeGuardianConsent } from "@/app/actions/guardian";
import { consentStatements, guardianConsentBundle, licenseTextFor } from "@/lib/guardian";
import { copy } from "@/lib/i18n";
import { guardianPageLocale } from "@/lib/locale";

export const metadata: Metadata = {
  title: "Guardian",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function GuardianManagePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string; done?: string }>;
}) {
  const query = await searchParams;
  const token = query.token ?? "";
  const locale = await guardianPageLocale();
  const t = copy(locale);
  const licenseState = token ? await guardianManageLicense(token) : "invalid";
  if (licenseState === "invalid") {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <p className="text-xs uppercase tracking-[0.22em] text-gold">{t.guardianKicker}</p>
        <h1 className="mt-2 font-serif text-5xl">{t.guardianManageTitle}</h1>
        <p className="mt-4 text-sm text-stamp">{t.guardianManageInvalid}</p>
      </div>
    );
  }
  const showRenew = licenseState === "renew" && query.done !== "revoked";
  const showCurrent = query.done === "licensed" || licenseState === "current";
  const bundle = guardianConsentBundle(locale);
  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">{t.guardianKicker}</p>
      <h1 className="mt-2 font-serif text-5xl">{t.guardianManageTitle}</h1>
      <p className="mt-4 text-ink/80">{t.guardianManageBody}</p>
      {query.done === "revoked" || licenseState === "revoked" ? <p className="mt-4 text-sm text-ocean">{t.guardianRevoked}</p> : null}
      {showCurrent ? <p className="mt-4 text-sm text-ocean">{t.licenseCurrent}</p> : null}
      {query.error === "consent-text" ? (
        <p className="mt-4 text-sm text-stamp">{t.guardianConsentTextError}</p>
      ) : query.error ? (
        <p className="mt-4 text-sm text-stamp">{t.guardianManageInvalid}</p>
      ) : null}
      {showRenew ? (
        <form action={renewGuardianVideoLicense} className="mt-8 space-y-3 border border-line bg-white px-4 py-4">
          <p className="text-sm text-ink/80">{t.renewLicenseBody}</p>
          <p className="text-sm text-ink/80">{consentStatements(locale).judges}</p>
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="consentLocale" value={bundle.locale} />
          <input type="hidden" name="consentVersion" value={bundle.version} />
          <input type="hidden" name="consentText" value={bundle.text} />
          <input type="hidden" name="consentHash" value={bundle.hash} />
          <label className="flex items-start gap-2 text-sm">
            <input className="mt-1" type="checkbox" name="license" value="on" required />
            <span>{licenseTextFor(locale)}</span>
          </label>
          <button className="border border-ocean px-4 py-2 text-ocean" type="submit">
            {t.renewLicense}
          </button>
        </form>
      ) : null}
      <form action={revokeGuardianConsent} className="mt-8">
        <input type="hidden" name="token" value={token} />
        <button className="border border-ocean px-4 py-2 text-ocean" type="submit">
          {t.revokeConsent}
        </button>
      </form>
      <form action={deleteByGuardianManage} className="mt-4 space-y-3">
        <input type="hidden" name="token" value={token} />
        <label className="flex items-start gap-2 text-sm">
          <input className="mt-1" type="checkbox" name="confirm" value="yes" required />
          <span>{t.guardianDeleteConfirm}</span>
        </label>
        <button className="bg-stamp px-4 py-2 text-paper" type="submit">
          {t.deleteAccount}
        </button>
      </form>
    </div>
  );
}
