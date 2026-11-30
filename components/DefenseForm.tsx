"use client";

import { useActionState } from "react";
import { submitDefense } from "@/app/actions/conduct";
import { copy } from "@/lib/i18n";
import type { Locale } from "@/lib/locale-path";

export function DefenseForm({ locale = "en" }: { locale?: Locale }) {
  const t = copy(locale);
  const [state, action, pending] = useActionState(submitDefense, { error: null, sent: false });
  if (state.sent) return <p className="mt-6 text-sm text-ocean">{t.defenseSent}</p>;
  return (
    <form action={action} className="mt-6 space-y-3">
      {state.error ? <p className="text-sm text-stamp">{state.error}</p> : null}
      <label className="block text-sm">
        {t.defenseYours}
        <textarea className="mt-1 w-full border border-line bg-white px-3 py-2" name="defense" rows={6} required maxLength={4000} />
      </label>
      <button className="min-h-12 bg-ocean px-4 text-paper" type="submit" disabled={pending}>
        {pending ? t.sending : t.sendDefense}
      </button>
    </form>
  );
}
