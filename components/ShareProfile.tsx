"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";

/**
 * Share button, icon only (Bruno 02/12: no text label). Phone: the device's native share sheet.
 * Desktop: copies the link and says "Link copied" (Bruno 09/12 10:24/10:25).
 */
export function ShareProfile({ path, title, copiedLabel }: { path: string; title: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = new URL(path, window.location.origin).toString();
    const coarse = window.matchMedia?.("(pointer: coarse)").matches;
    if (coarse && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // Cancelled or refused: fall through to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt(copiedLabel, url);
    }
  }
  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={share}
        aria-label="Share"
        title="Share"
        data-testid="athlete-share"
        className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#d9dde0] bg-white text-[#0b0d0e] hover:border-[#3f6b00]"
      >
        <Icon name="share" className="h-5 w-5" />
      </button>
      {copied ? (
        <span role="status" className="absolute left-12 whitespace-nowrap rounded bg-[#0b0d0e] px-2 py-1 text-[12px] text-white">
          {copiedLabel}
        </span>
      ) : null}
    </span>
  );
}
