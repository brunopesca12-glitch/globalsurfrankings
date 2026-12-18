"use client";

import { useEffect, useState } from "react";
import { firstVisitCookieWrite } from "@/lib/first-visit";
import type { Locale } from "@/lib/locale-path";

const COPY = {
  en: { text: "New here? See how GSR works →", close: "Close", href: "/league" },
  pt: { text: "Primeira vez aqui? Veja como a GSR funciona →", close: "Fechar", href: "/pt/league" },
} as const;

/**
 * Thin strip above the leaderboard menu.
 * The cookie is written on the first paint, so a later visit does not show it,
 * whether or not it was closed.
 */
export function FirstVisitBanner({ locale, seen }: { locale: Locale; seen: boolean }) {
  const [open, setOpen] = useState(!seen);
  useEffect(() => {
    if (seen) return;
    document.cookie = firstVisitCookieWrite();
  }, [seen]);
  if (!open) return null;
  const copy = COPY[locale];
  return (
    <div
      data-testid="first-visit-banner"
      className="flex h-[34px] items-center justify-center gap-4 bg-[#0b0d0e] px-5 text-[14px] text-[#fafafa]"
    >
      <a href={copy.href} className="text-[#c8ff3d] underline">
        {copy.text}
      </a>
      <button
        type="button"
        aria-label={copy.close}
        data-testid="first-visit-dismiss"
        className="inline-flex h-[34px] w-8 items-center justify-center text-[18px] leading-none"
        onClick={() => setOpen(false)}
      >
        ×
      </button>
    </div>
  );
}
