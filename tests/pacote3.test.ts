import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CUT_OFF_ALERT } from "@/lib/modality";
import { decideSubmission } from "@/lib/submission-check";
import { matchWave, packDense, type DenseHashes } from "@/lib/wave-match";
import { fixtureFingerprint, STORED_HASH_COUNT } from "@/lib/wave-fingerprint";
import type { WaveObservation } from "@/lib/modality";

function seen(partial: Partial<WaveObservation> = {}): WaveObservation {
  return {
    setting: "pool",
    stance: "frontside",
    tube: "yes",
    aerial: "no",
    size: "small",
    paddleIn: "yes",
    confidence: 0.9,
    stillRiding: "no",
    startsMidRide: "no",
    ...partial,
  };
}

const hashes = fixtureFingerprint("pacote3").frameHashes;

describe("Pacote 3 validation", () => {
  it("alerts on a cut-off start or end instead of refusing", () => {
    const start = decideSubmission({
      attested: true,
      themeSlug: "pool-tube",
      videoUrl: null,
      contentSha256: "p3",
      frameHashes: hashes,
      readable: true,
      known: [],
      observation: seen({ startsMidRide: "yes" }),
      visionConfigured: true,
    });
    expect(start).toMatchObject({ ok: false, cutOff: true, error: CUT_OFF_ALERT.en });
    const end = decideSubmission({
      attested: true,
      themeSlug: "pool-tube",
      videoUrl: null,
      contentSha256: "p3",
      frameHashes: hashes,
      readable: true,
      known: [],
      observation: seen({ stillRiding: "yes" }),
      visionConfigured: true,
      locale: "pt",
    });
    expect(end).toMatchObject({ ok: false, cutOff: true, error: CUT_OFF_ALERT.pt });
  });

  it("holds a cut-off wave the surfer submitted anyway, out of the queue", () => {
    const decision = decideSubmission({
      attested: true,
      themeSlug: "pool-tube",
      videoUrl: null,
      contentSha256: "p3",
      frameHashes: hashes,
      readable: true,
      known: [],
      observation: seen({ startsMidRide: "yes" }),
      visionConfigured: true,
      submitDespiteCutoff: true,
    });
    expect(decision).toMatchObject({
      ok: true,
      reviewStatus: "PENDING_REVIEW",
      modalityNote: "surfer submitted despite cut-off alert",
    });
  });

  it("holds a glaring same-surfer mismatch and never auto-rejects", () => {
    const decision = decideSubmission({
      attested: true,
      themeSlug: "pool-tube",
      videoUrl: null,
      contentSha256: "p3",
      frameHashes: hashes,
      readable: true,
      known: [],
      observation: seen({ referenceStance: "no" }),
      visionConfigured: true,
      hasReferences: true,
    });
    expect(decision).toMatchObject({ ok: true, reviewStatus: "PENDING_REVIEW" });
  });

  it("skips the same-surfer check on a first wave", () => {
    const decision = decideSubmission({
      attested: true,
      themeSlug: "pool-tube",
      videoUrl: null,
      contentSha256: "p3",
      frameHashes: hashes,
      readable: true,
      known: [],
      observation: seen({ referenceStance: "no" }),
      visionConfigured: true,
      hasReferences: false,
    });
    expect(decision).toMatchObject({ ok: true, reviewStatus: "CLEAR" });
  });

  it("holds an upload that has no frame hashes", () => {
    const decision = decideSubmission({
      attested: true,
      themeSlug: "pool-tube",
      videoUrl: null,
      contentSha256: "p3",
      frameHashes: [],
      readable: true,
      known: [],
      observation: seen(),
      visionConfigured: true,
    });
    expect(decision).toMatchObject({ ok: true, reviewStatus: "PENDING_REVIEW" });
  });

  it("stores 24 hashes and still matches a legacy 12-hash row", () => {
    expect(STORED_HASH_COUNT).toBe(24);
    const hash = (n: number) => n.toString(16).padStart(16, "0");
    const dense: DenseHashes = {
      full: Array.from({ length: 12 }, (_, i) => hash(i + 1)),
      center: Array.from({ length: 12 }, (_, i) => hash(i + 21)),
      fullFlipped: Array.from({ length: 12 }, (_, i) => hash(i + 41)),
      centerFlipped: Array.from({ length: 12 }, (_, i) => hash(i + 61)),
    };
    const packed = packDense(dense);
    const legacy = [...dense.full.slice(0, 6), ...dense.center.slice(0, 6)];
    const modern = [...dense.full, ...dense.center];
    expect(matchWave(legacy, packed)?.kind).toBe("same");
    expect(matchWave(modern, packed)?.kind).toBe("same");
  });

  it("keeps PENDING_REVIEW out of the judging draw", () => {
    const queue = readFileSync("lib/judge-queue.ts", "utf8");
    expect(queue).toContain('reviewStatus: "CLEAR"');
    expect(queue).toContain("SUBMITTED_DRAW_WHERE");
  });

  it("records the one-year re-edit ban in the Constitution and rules", () => {
    const constitution = readFileSync("content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md", "utf8");
    expect(constitution).toContain("Deliberately re-editing a wave that has already been entered");
    expect(constitution).toContain("banned from the platform for one year");
    const rules = readFileSync("app/rules/page.tsx", "utf8");
    expect(rules).toContain("Re-editing a wave that has already been entered");
    expect(rules).not.toContain("Every wave is accepted and goes to human review.");
    const pt = readFileSync("components/pt/Pages.tsx", "utf8");
    expect(pt).toContain("Reeditar uma onda que já foi inscrita");
  });
});
