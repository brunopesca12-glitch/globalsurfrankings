"use client";

import { useActionState } from "react";
import { flagPublished, type FlagState } from "@/app/actions/review";
import { copy } from "@/lib/i18n";
import type { Locale } from "@/lib/locale-path";
import { REMOVAL_REASONS } from "@/lib/removal-reasons";

export function FlagWave({ entryId, ballotId, locale = "en" }: { entryId?: string; ballotId?: string; locale?: Locale }) {
  const [state, action, pending] = useActionState(flagPublished, { error: null, sent: false } satisfies FlagState);
  const t = copy(locale);
  if (state.sent) {
    return <p className="text-sm text-ocean">{t.reportSent}</p>;
  }
  return (
    <form action={action} className="space-y-2">
      {state.error ? <p className="text-sm text-stamp">{state.error}</p> : null}
      {entryId ? <input type="hidden" name="entryId" value={entryId} /> : null}
      {ballotId ? <input type="hidden" name="ballotId" value={ballotId} /> : null}
      <label className="block text-sm">
        {t.reportLabel}
        <select className="mt-1 w-full border border-line bg-white px-3 py-2" name="reason" required defaultValue="">
          <option value="" disabled>
            {t.reportChoose}
          </option>
          {REMOVAL_REASONS.map((reason) => (
            <option key={reason.id} value={reason.id}>
              {locale === "pt" ? reason.pt : reason.en}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        {t.reportHint}
        <input className="mt-1 w-full border border-line bg-white px-3 py-2" name="detail" maxLength={200} />
      </label>
      <button className="border border-line px-3 py-2 text-sm" type="submit" disabled={pending}>
        {pending ? t.sending : t.reportLabel}
      </button>
    </form>
  );
}
