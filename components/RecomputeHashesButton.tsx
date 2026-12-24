"use client";

import { useState } from "react";
import { backfillMissingHashes } from "@/app/actions/review";

const button = "border border-line px-3 py-2 text-sm disabled:opacity-60";

type BackfillBody = {
  updated?: number;
  afterMissing?: number;
};

/**
 * Recompute missing fingerprints one wave at a time so the desk can see progress.
 * The no-script form still posts the same admin server action.
 */
export function RecomputeHashesButton({ missing }: { missing: number }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    let updated = 0;
    let remaining = missing;
    setStatus(`Working… 0 recomputed, ${remaining} still missing.`);
    try {
      while (remaining > 0) {
        const before = remaining;
        const response = await fetch("/api/admin/backfill-hashes?limit=1", { method: "POST" });
        if (!response.ok) throw new Error("failed");
        const body = (await response.json()) as BackfillBody;
        const stepUpdated = typeof body.updated === "number" ? body.updated : 0;
        remaining = typeof body.afterMissing === "number" ? body.afterMissing : remaining;
        updated += stepUpdated;
        setStatus(`Working… ${updated} recomputed, ${remaining} still missing.`);
        if (stepUpdated === 0 || remaining >= before) break;
      }
      window.location.href = `/admin/review?saved=hashes&updated=${updated}&missing=${remaining}`;
    } catch {
      setStatus("Hashes could not be recomputed from the stored file. The waves stay on this count.");
      setBusy(false);
    }
  }

  return (
    <div className="mt-4">
      <button className={button} type="button" disabled={busy} aria-busy={busy} onClick={run} data-testid="recompute-hashes">
        {busy ? "Working…" : "Recompute missing fingerprints"}
      </button>
      {status ? (
        <p className="mt-2 text-sm text-ink/70" aria-live="polite" data-testid="recompute-progress">
          {status}
        </p>
      ) : null}
      <noscript>
        <form action={backfillMissingHashes} className="mt-2">
          <button className={button} type="submit">
            Recompute missing fingerprints
          </button>
        </form>
      </noscript>
    </div>
  );
}
