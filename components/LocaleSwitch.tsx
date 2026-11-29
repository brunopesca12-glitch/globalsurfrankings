"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isPtPath, localeHref, toLocale } from "@/lib/locale-path";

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
  return (
    <Link href={dest} className={className}>
      {children}
    </Link>
  );
}

export function LocaleSwitch() {
  const path = usePathname() || "/";
  const pt = isPtPath(path);
  return (
    <p className="flex items-center gap-1 text-sm">
      <Link href={toLocale(path, "en")} className={pt ? "text-ink/50 hover:text-ocean" : "text-ocean"} aria-current={pt ? undefined : "page"}>
        EN
      </Link>
      <span aria-hidden="true">/</span>
      <Link href={toLocale(path, "pt")} className={pt ? "text-ocean" : "text-ink/50 hover:text-ocean"} aria-current={pt ? "page" : undefined}>
        PT
      </Link>
    </p>
  );
}
