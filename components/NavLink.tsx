"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { LocaleHref } from "@/components/LocaleSwitch";

function bare(path: string): string {
  if (path === "/pt") return "/";
  if (path.startsWith("/pt/")) return path.slice(3) || "/";
  return path;
}

export function NavLink({
  href,
  match,
  className,
  activeClassName,
  idleClassName,
  children,
}: {
  href: string;
  match: "ranking" | "lineup" | "judge" | "about" | "account";
  className: string;
  activeClassName: string;
  idleClassName: string;
  children: ReactNode;
}) {
  const path = bare(usePathname() || "/");
  const on =
    match === "ranking"
      ? path === "/ranking" || path.startsWith("/ranking/")
      : match === "lineup"
        ? path === "/lineup" || path.startsWith("/lineup/") || path === "/videos" || path.startsWith("/videos/")
        : match === "judge"
          ? path === "/judge" || path.startsWith("/judge/")
          : match === "about"
            ? path === "/how-it-works"
            : path === "/profile" ||
              path === "/my-waves" ||
              path.startsWith("/account") ||
              path === "/sign-in" ||
              path === "/sign-up";
  return (
    <LocaleHref href={href} className={`${className} ${on ? activeClassName : idleClassName}`}>
      {children}
    </LocaleHref>
  );
}
