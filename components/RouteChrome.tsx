"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, type ReactNode } from "react";
import { mainChromeClass, routeChrome } from "@/lib/route-chrome";

/**
 * RootLayout is a Server Component and does not re-run on <Link> / router.push.
 * Chrome that depends on the route (footer, body class, main padding) is decided
 * here from usePathname(), which updates on every client-side navigation.
 * Header stays mounted on every route so a trip out of /judge/confirm or /practice
 * never leaves the visitor without Home or the top menu.
 */
export function RouteChrome({
  header,
  footer,
  children,
}: {
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname() || "/";
  const chrome = routeChrome(pathname);

  useLayoutEffect(() => {
    document.body.classList.toggle("gsr-judge-home", chrome.judgeHome);
    document.body.dataset.athleteCard = chrome.athleteCard ? "1" : "0";
    document.body.dataset.judgeHome = chrome.judgeHome ? "1" : "0";
    document.body.dataset.focusRoute = chrome.focus ? "1" : "0";
  }, [chrome.athleteCard, chrome.focus, chrome.judgeHome]);

  const hideFooter = chrome.focus || chrome.athleteCard;

  return (
    <div
      data-testid="route-chrome"
      data-focus={chrome.focus ? "1" : "0"}
      data-athlete-card={chrome.athleteCard ? "1" : "0"}
      data-judge-home={chrome.judgeHome ? "1" : "0"}
    >
      {header}
      <main className={mainChromeClass(chrome)}>{children}</main>
      <div hidden={hideFooter} data-testid="route-footer" data-hidden={hideFooter ? "1" : "0"}>
        {footer}
      </div>
    </div>
  );
}
