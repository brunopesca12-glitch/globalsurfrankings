"use client";

import { useActionState } from "react";
import { flagPublished, type FlagState } from "@/app/actions/review";
import { copy } from "@/lib/i18n";
import type { Locale } from "@/lib/locale-path";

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
        {t.seenBefore}
        <input className="mt-1 w-full border border-line bg-white px-3 py-2" name="note" maxLength={500} placeholder={t.seenWhere} />
      </label>
      <button className="border border-line px-3 py-2 text-sm" type="submit" disabled={pending}>
        {pending ? t.sending : t.seenBefore}
      </button>
    </form>
  );
}
