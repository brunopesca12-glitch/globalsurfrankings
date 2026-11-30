import type { Metadata } from "next";
import { deleteMinorByGuardian } from "@/app/actions/guardian";
import { refuseClosedGuardian, guardianPageMetadata } from "@/lib/guardian-gate";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export async function generateMetadata(): Promise<Metadata> {
  return guardianPageMetadata({ locale: "en", title: "Delete a minor's account" });
}

export default async function GuardianDeletePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string; done?: string }>;
}) {
  refuseClosedGuardian();
  const query = await searchParams;
  const t = copy(await getLocale());
  if (query.done === "1") {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="font-serif text-5xl">{t.guardianDeletedTitle}</h1>
        <p className="mt-4 text-ink/80">{t.guardianDeletedBody}</p>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">{t.guardianKicker}</p>
      <h1 className="mt-2 font-serif text-5xl">{t.guardianDeleteTitle}</h1>
      <p className="mt-4 text-ink/80">{t.guardianDeleteBody}</p>
      {query.error ? <p className="mt-4 text-sm text-stamp">{t.guardianDeleteError}</p> : null}
      <form action={deleteMinorByGuardian} className="mt-8 space-y-4">
        <input type="hidden" name="token" value={query.token ?? ""} />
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
