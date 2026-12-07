"use client";

import Link from "next/link";
import { useState } from "react";

/**
 * One dismissible line above the ballot. It replaces the old welcome screen, which
 * stood between the judge and the first clip. Onboarding is marked on the server
 * when the ballot is shown, so dismissing only hides this line.
 */
export function JudgeIntro({
  text,
  gotIt,
  skip,
  skipHref,
}: {
  text: string;
  gotIt: string;
  skip: string;
  skipHref: string;
}) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div
      className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 border border-line bg-white px-3 py-2 text-sm text-ink/80"
      data-testid="judge-intro"
      role="note"
    >
      <span className="min-w-0 flex-1">{text}</span>
      <button type="button" className="min-h-9 text-ocean" onClick={() => setOpen(false)}>
        {gotIt}
      </button>
      <Link href={skipHref} className="min-h-9 py-1 text-ink/60">
        {skip}
      </Link>
    </div>
  );
}
