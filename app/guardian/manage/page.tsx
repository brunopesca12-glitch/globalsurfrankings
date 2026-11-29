import type { Metadata } from "next";
import { deleteByGuardianManage, renewGuardianVideoLicense, revokeGuardianConsent } from "@/app/actions/guardian";
import { GUARDIAN_VIDEO_LICENSE } from "@/lib/guardian";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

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
  const t = copy(await getLocale());
  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Guardian</p>
      <h1 className="mt-2 font-serif text-5xl">Consent</h1>
      <p className="mt-4 text-ink/80">
        Revoking closes the account again and removes its videos. Deleting removes the account. The consent record is
        kept for five years.
      </p>
      {query.done === "revoked" ? <p className="mt-4 text-sm text-ocean">Consent revoked. The videos are removed.</p> : null}
      {query.done === "licensed" ? <p className="mt-4 text-sm text-ocean">{t.renewLicense}</p> : null}
      {query.error ? <p className="mt-4 text-sm text-stamp">This link is invalid or has expired.</p> : null}
      <form action={renewGuardianVideoLicense} className="mt-8 space-y-3 border border-line bg-white px-4 py-4">
        <p className="text-sm text-ink/80">{t.renewLicenseBody}</p>
        <input type="hidden" name="token" value={token} />
        <label className="flex items-start gap-2 text-sm">
          <input className="mt-1" type="checkbox" name="license" value="on" required />
          <span>{GUARDIAN_VIDEO_LICENSE}</span>
        </label>
        <button className="border border-ocean px-4 py-2 text-ocean" type="submit">
          {t.renewLicense}
        </button>
      </form>
      <form action={revokeGuardianConsent} className="mt-8">
        <input type="hidden" name="token" value={token} />
        <button className="border border-ocean px-4 py-2 text-ocean" type="submit">
          Revoke consent
        </button>
      </form>
      <form action={deleteByGuardianManage} className="mt-4 space-y-3">
        <input type="hidden" name="token" value={token} />
        <label className="flex items-start gap-2 text-sm">
          <input className="mt-1" type="checkbox" name="confirm" value="yes" required />
          <span>Delete the account.</span>
        </label>
        <button className="bg-stamp px-4 py-2 text-paper" type="submit">
          Delete the account
        </button>
      </form>
    </div>
  );
}
