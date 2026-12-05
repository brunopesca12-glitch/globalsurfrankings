"use client";

import { useEffect, useState } from "react";
import { BALLOT_ERROR_COPY } from "@/lib/place-confirm";
import type { Locale } from "@/lib/locale-path";

/** The page's language from the URL, then the <html lang> the layout wrote. */
export function errorScreenLocale(pathname: string, htmlLang: string): Locale {
  if (pathname === "/pt" || pathname.startsWith("/pt/")) return "pt";
  return htmlLang.toLowerCase().startsWith("pt") ? "pt" : "en";
}

/**
 * Error boundary body for the judge screens. A failed render (for example a
 * database timeout) shows this in EN or PT instead of a blank "Application error".
 */
export function JudgeErrorScreen({ error, reset, locale: fixed }: { error: Error & { digest?: string }; reset: () => void; locale?: Locale }) {
  const [locale, setLocale] = useState<Locale>(fixed ?? "en");
  useEffect(() => {
    if (!fixed) setLocale(errorScreenLocale(window.location.pathname, document.documentElement.lang || ""));
    console.error("judge screen error", error.digest ?? error.message);
  }, [error, fixed]);
  const t = BALLOT_ERROR_COPY[locale];
  const home = locale === "pt" ? "/pt/judge/ballot" : "/judge/ballot";
  return (
    <div className="mx-auto max-w-xl px-5 py-16" role="alert">
      <h1 className="font-serif text-4xl">{t.title}</h1>
      <p className="mt-4 text-lg text-ink/80">{t.body}</p>
      {error.digest ? <p className="mt-2 text-xs text-ink/50">Ref. {error.digest}</p> : null}
      <div className="mt-8 flex flex-col gap-3">
        <button type="button" className="min-h-12 bg-ocean px-5 py-3 text-paper" onClick={() => {
            // A server render failed, so a client-only reset would replay the same error. Load the page again.
            reset();
            window.location.reload();
          }}>
          {t.retry}
        </button>
        <a href={home} className="min-h-12 border border-line px-5 py-3 text-center">
          {t.home}
        </a>
      </div>
    </div>
  );
}
