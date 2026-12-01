"use client";

import { useActionState } from "react";
import { requestDataRights, type RequestState } from "@/app/actions/privacy-request";
import { copy } from "@/lib/i18n";
import type { Locale } from "@/lib/locale-path";
import { PRIVACY_REQUEST_FILED } from "@/lib/notices";

export function PrivacyRequestForm({ locale = "en" }: { locale?: Locale }) {
  const [state, action, pending] = useActionState(requestDataRights, { error: null, sent: false } satisfies RequestState);
  const t = copy(locale);
  if (state.sent) return <p className="mt-4 text-sm text-ocean">{locale === "pt" ? t.requestFiled : PRIVACY_REQUEST_FILED}</p>;
  return (
    <form action={action} className="mt-4 space-y-3">
      {state.error ? <p className="text-sm text-stamp">{state.error}</p> : null}
      <label className="block text-sm">
        {t.request}
        <select className="mt-1 w-full border border-line bg-white px-3 py-2" name="kind" defaultValue="ACCESS">
          <option value="ACCESS">{t.accessData}</option>
          <option value="CORRECTION">{t.correctData}</option>
          <option value="DELETION">{t.deleteMyAccount}</option>
        </select>
      </label>
      <label className="block text-sm">
        {t.note}
        <textarea className="mt-1 w-full border border-line bg-white px-3 py-2" name="note" rows={3} maxLength={2000} />
      </label>
      <button className="min-h-12 bg-ocean px-4 text-paper" type="submit" disabled={pending}>
        {pending ? t.sending : t.sendRequest}
      </button>
    </form>
  );
}
