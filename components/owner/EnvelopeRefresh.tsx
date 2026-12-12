"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * While the platform renders a wave's envelope (lib/envelope-job.ts), My Waves reloads its data every 15 s,
 * for about 4 minutes, so the enveloped video replaces the "being prepared" note without a manual reload.
 */
export const ENVELOPE_REFRESH_MS = 15_000;
export const ENVELOPE_REFRESH_TRIES = 16;

export function EnvelopeRefresh() {
  const router = useRouter();
  useEffect(() => {
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (tries > ENVELOPE_REFRESH_TRIES) {
        clearInterval(timer);
        return;
      }
      router.refresh();
    }, ENVELOPE_REFRESH_MS);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
