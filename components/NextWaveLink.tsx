"use client";

import { useEffect, type ReactNode } from "react";
import { leaveSavedForNextWave, needsFreshJudgeLoad } from "@/lib/place-confirm";

/** Next wave / Keep judging: full document load, so the Next router cache is not reused. */
export function NextWaveLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      className={className}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        leaveSavedForNextWave(href, (next) => window.location.assign(next));
      }}
    >
      {children}
    </a>
  );
}

/**
 * On the saved screen the header "Judge" link can also reopen the cached ballot.
 * Capture those in-app clicks and load a fresh document instead.
 */
export function FreshJudgeNav() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a");
      if (!anchor?.href) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (!needsFreshJudgeLoad(anchor.href, window.location.origin)) return;
      event.preventDefault();
      leaveSavedForNextWave(anchor.href, (next) => window.location.assign(next));
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
