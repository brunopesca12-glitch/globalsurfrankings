"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { isPtPath, localeHref, pathLocale } from "@/lib/locale-path";

export { isPtPath, barePath, toLocale } from "@/lib/locale-path";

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
  const dest = localeHref(href, path);
  // /judge and /lineup have no /pt page. Remember Portuguese, then open the same URL.
  if (isPtPath(path) && dest === href) {
    return (
      <form action="/api/locale" method="post" className="contents">
        <input type="hidden" name="locale" value="pt" />
        <input type="hidden" name="next" value={href} />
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
  const [next, setNext] = useState(path);
  const [cookie, setCookie] = useState<string | undefined>(undefined);
  useEffect(() => {
    setNext(`${window.location.pathname}${window.location.search}`);
    const match = document.cookie.match(/(?:^|; )gsr-locale=([^;]*)/);
    setCookie(match?.[1] ? decodeURIComponent(match[1]) : undefined);
  }, [path]);
  const locale = pathLocale(path, cookie);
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
