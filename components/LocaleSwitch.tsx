"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const PUBLIC = new Set([
  "/",
  "/about",
  "/rules",
  "/terms",
  "/privacy",
  "/sponsors",
  "/surfers",
  "/judges",
  "/faq",
]);

export function isPtPath(path: string): boolean {
  return path === "/pt" || path.startsWith("/pt/");
}

export function barePath(path: string): string {
  if (path === "/pt") return "/";
  if (path.startsWith("/pt/")) return path.slice(3) || "/";
  return path;
}

export function toLocale(path: string, locale: "en" | "pt"): string {
  const bare = barePath(path);
  const target = PUBLIC.has(bare) ? bare : "/";
  if (locale === "en") return target;
  return target === "/" ? "/pt" : `/pt${target}`;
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
  const dest = isPtPath(path) && PUBLIC.has(href) ? toLocale(href, "pt") : href;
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
