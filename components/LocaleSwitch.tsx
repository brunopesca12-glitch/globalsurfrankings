"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { isPtPath, localeHref, LOCALE_COOKIE, pathLocale, type Locale } from "@/lib/locale-path";

export { isPtPath, barePath, toLocale } from "@/lib/locale-path";

const ActiveLocaleContext = createContext<Locale>("en");

/** Locale the server already chose (path, or the gsr-locale cookie on a page with no /pt twin). */
export function ActiveLocale({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <ActiveLocaleContext.Provider value={locale}>{children}</ActiveLocaleContext.Provider>;
}

function useActiveLocale(): Locale {
  return useContext(ActiveLocaleContext);
}

export function LocaleHref({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const path = usePathname() || "/";
  const locale = useActiveLocale();
  const dest = localeHref(href, path, locale);
  // /judge and /lineup have no /pt page. Remember Portuguese, then open the same URL.
  if (isPtPath(path) && !isPtPath(dest)) {
    return (
      <form action="/api/locale" method="post" className="contents">
        <input type="hidden" name="locale" value="pt" />
        <input type="hidden" name="next" value={dest} />
        <button
          type="submit"
          style={/\bp[xytrbl]?-/.test(className ?? "") ? undefined : { padding: 0 }}
          className={`${/\bborder\b|\bbg-/.test(className ?? "") ? "cursor-pointer font-inherit" : "cursor-pointer border-0 bg-transparent font-inherit text-inherit"} ${className ?? ""}`}
        >
          {children}
        </button>
      </form>
    );
  }
  return (
    <Link href={dest} className={className}>
      {children}
    </Link>
  );
}

export function LocaleSwitch() {
  const path = usePathname() || "/";
  const active = useActiveLocale();
  const [next, setNext] = useState(path);
  const [cookie, setCookie] = useState<string | undefined>(undefined);
  useEffect(() => {
    setNext(`${window.location.pathname}${window.location.search}`);
    const match = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]*)`));
    setCookie(match?.[1] ? decodeURIComponent(match[1]) : undefined);
  }, [path]);
  // The cookie is read after paint. Until then the server locale keeps /judge in Portuguese.
  const locale = pathLocale(path, cookie ?? active);
  const pt = locale === "pt";
  return (
    <form action="/api/locale" method="post" className="flex items-center gap-1 text-[13px]">
      <input type="hidden" name="next" value={next} />
      <button
        type="submit"
        name="locale"
        value="pt"
        className={`inline-flex min-h-11 min-w-11 items-center justify-center px-1 ${pt ? "font-semibold text-[#0b0d0e]" : "text-[#59636a]"}`}
        aria-current={pt ? "page" : undefined}
      >
        PT
      </button>
      <span aria-hidden="true" className="text-[#59636a]">
        ·
      </span>
      <button
        type="submit"
        name="locale"
        value="en"
        className={`inline-flex min-h-11 min-w-11 items-center justify-center px-1 ${pt ? "text-[#59636a]" : "font-semibold text-[#0b0d0e]"}`}
        aria-current={pt ? undefined : "page"}
      >
        EN
      </button>
    </form>
  );
}
