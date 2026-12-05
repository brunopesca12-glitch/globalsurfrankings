"use client";

import Link from "next/link";
import { useActionState } from "react";
import { acceptCurrentTerms, type TermsAcceptState } from "@/app/actions/terms";
import { lightButton } from "@/components/light-ui";
import { copy } from "@/lib/i18n";
import { TERMS_VERSION } from "@/lib/legal";
import type { Locale } from "@/lib/locale-path";

function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p className="border border-stamp/40 bg-white px-3 py-2 text-sm text-stamp" role="alert">
      {message}
    </p>
  );
}

export function TermsReacceptForm({ locale = "en" }: { locale?: Locale }) {
  const [state, action, pending] = useActionState(acceptCurrentTerms, { error: null } satisfies TermsAcceptState);
  const t = copy(locale);
  const termsHref = locale === "pt" ? "/pt/terms" : "/terms";
  return (
    <form action={action} className="mt-6 space-y-4 border border-line bg-white px-4 py-4">
      <input type="hidden" name="locale" value={locale} />
      <p className="text-sm text-ink/80" role="status">
        {t.termsReaccept} {t.termsVersionLabel} {TERMS_VERSION}.
      </p>
      <ErrorNote message={state.error} />
      <label className="block text-sm">
        <input className="mt-1" type="checkbox" name="terms" required />{" "}
        <Link href={termsHref} className="text-ocean">
          {t.termsAdult}
        </Link>
      </label>
      <button className={lightButton} type="submit" disabled={pending}>
        {t.acceptCurrentTerms}
      </button>
    </form>
  );
}
