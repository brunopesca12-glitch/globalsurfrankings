"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { chromeLocale, hrefForLocale, isPtPath, type Locale } from "@/lib/locale-path";

export { isPtPath, barePath, toLocale } from "@/lib/locale-path";

export function LocaleHref({
  href,
  locale,
  className,
  children,
}: {
  href: string;
  locale: Locale;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={hrefForLocale(href, locale)} className={className}>
      {children}
    </Link>
  );
}

export function LocaleSwitch() {
  const path = usePathname() || "/";
  const [next, setNext] = useState(path);
  const [cookie, setCookie] = useState<string | undefined>(undefined);
  useEffect(() => {
    setNext(`${window.location.pathname}${window.location.search}`);
    const match = document.cookie.match(/(?:^|; )gsr-locale=([^;]*)/);
    setCookie(match?.[1] ? decodeURIComponent(match[1]) : undefined);
  }, [path]);
  const locale = chromeLocale(path, isPtPath(path) ? undefined : cookie);
  const pt = locale === "pt";
  return (
    <form action="/api/locale" method="post" className="flex items-center gap-1 text-sm">
      <input type="hidden" name="next" value={next} />
      <button
        type="submit"
        name="locale"
        value="en"
        className={pt ? "text-ink/50 hover:text-ocean" : "text-ocean"}
        aria-current={pt ? undefined : "page"}
      >
        EN
      </button>
      <span aria-hidden="true">/</span>
      <button
        type="submit"
        name="locale"
        value="pt"
        className={pt ? "text-ocean" : "text-ink/50 hover:text-ocean"}
        aria-current={pt ? "page" : undefined}
      >
        PT
      </button>
    </form>
  );
}
