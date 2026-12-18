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
  match: "ranking" | "leaderboard" | "hashboards" | "judge" | "about" | "account";
  className: string;
  activeClassName: string;
  idleClassName: string;
  children: ReactNode;
}) {
  const path = bare(usePathname() || "/");
  const on =
    match === "ranking"
      ? path === "/ranking" || path.startsWith("/ranking/")
      : match === "leaderboard"
        ? path === "/" || path === "/ranking" || path.startsWith("/ranking/")
        : match === "hashboards"
        ? path === "/hashboards" || path.startsWith("/hashboards/") || path === "/board" || path.startsWith("/board/")
        : match === "judge"
          ? path === "/judge" || path.startsWith("/judge/")
          : match === "about"
            ? path === "/league" || path.startsWith("/league/")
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
