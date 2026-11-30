"use client";

import { useActionState } from "react";
import { requestDataRights, type RequestState } from "@/app/actions/privacy-request";
import { copy } from "@/lib/i18n";
import type { Locale } from "@/lib/locale-path";

export function PrivacyRequestForm({ locale }: { locale: Locale }) {
  const t = copy(locale);
  const [state, action, pending] = useActionState(requestDataRights, { error: null, sent: false } satisfies RequestState);
  if (state.sent) return <p className="mt-4 text-sm text-ocean">{t.privacyFiled}</p>;
  return (
    <form action={action} className="mt-4 space-y-3">
      {state.error ? <p className="text-sm text-stamp">{state.error}</p> : null}
      <label className="block text-sm">
        {t.privacyRequest}
        <select className="mt-1 w-full border border-line bg-white px-3 py-2" name="kind" defaultValue="ACCESS">
          <option value="ACCESS">{t.privacyAccess}</option>
          <option value="CORRECTION">{t.privacyCorrection}</option>
          <option value="DELETION">{t.privacyDeletion}</option>
        </select>
      </label>
      <label className="block text-sm">
        {t.privacyNote}
        <textarea className="mt-1 w-full border border-line bg-white px-3 py-2" name="note" rows={3} maxLength={2000} />
      </label>
      <button className="min-h-12 bg-ocean px-4 text-paper" type="submit" disabled={pending}>
        {pending ? t.privacySending : t.privacySend}
      </button>
    </form>
  );
}
