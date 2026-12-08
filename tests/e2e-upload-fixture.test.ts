import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import ffmpegStatic from "ffmpeg-static";

const FFMPEG = process.env.FFMPEG_PATH || (typeof ffmpegStatic === "string" && ffmpegStatic ? ffmpegStatic : "ffmpeg");
import { isNearDuplicate } from "@/lib/perceptual-hash";
import { sampleFrames } from "@/lib/video-frames";
import { REAL_CLIP_FIXTURE, realClipVariantArgs, uploadFileFor } from "./e2e-staging/helpers";

/**
 * The staging e2e upload used to be a generated "life" noise clip. It now comes from Bruno's own
 * footage (committed fixture), flipped/cropped/trimmed differently per run so the app's
 * near-duplicate check (lib/duplicates.ts) does not refuse it.
 */
const MAX_UPLOAD_BYTES = 64 * 1024 * 1024;

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

async function hashesOf(file: string): Promise<string[]> {
  return (await sampleFrames(new Uint8Array(readFileSync(file)))).hashes;
}

describe("e2e upload fixture: flipped real clip, varied per run", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "gsr-fixture-test-"));

  it("the committed fixture is a small real clip (≤64 MB)", () => {
    expect(statSync(REAL_CLIP_FIXTURE).size).toBeLessThan(5 * 1024 * 1024);
  });

  it("mirrors horizontally only (never upside down) and varies crop, trim start and length", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const args = realClipVariantArgs("/dev/null", seeded(seed));
      const vf = args[args.indexOf("-vf") + 1]!;
      expect(vf.startsWith("hflip,crop=")).toBe(true);
      expect(vf).not.toContain("vflip");
      seen.add(args.join(" "));
    }
    expect(seen.size).toBeGreaterThan(30);
    const lengths = new Set<string>();
    // One continuous stream: fresh LCGs seeded 1..40 give correlated draws, unlike Math.random.
    const stream = seeded(20261207);
    for (let i = 0; i < 40; i += 1) {
      const args = realClipVariantArgs("/dev/null", stream);
      const offset = Number(args[args.indexOf("-ss") + 1]);
      const length = Number(args[args.indexOf("-t") + 1]);
      expect(length).toBeGreaterThanOrEqual(4.0);
      expect(length).toBeLessThanOrEqual(9.2);
      expect(offset).toBeGreaterThanOrEqual(0);
      expect(offset + length).toBeLessThanOrEqual(9.27);
      lengths.add(length.toFixed(2));
    }
    expect(lengths.size).toBeGreaterThan(20);
  });

  it("uploadFileFor writes a playable clip ≤64 MB and honours GSR_E2E_UPLOAD_FILE", () => {
    const file = uploadFileFor("unit");
    const size = statSync(file).size;
    expect(size).toBeGreaterThan(100_000);
    expect(size).toBeLessThanOrEqual(MAX_UPLOAD_BYTES);
    const prev = process.env.GSR_E2E_UPLOAD_FILE;
    process.env.GSR_E2E_UPLOAD_FILE = REAL_CLIP_FIXTURE;
    try {
      expect(uploadFileFor("unit")).toBe(REAL_CLIP_FIXTURE);
    } finally {
      if (prev === undefined) delete process.env.GSR_E2E_UPLOAD_FILE;
      else process.env.GSR_E2E_UPLOAD_FILE = prev;
    }
  });

  it("variants are not near duplicates of the master or of each other (app's own frame hashes)", async () => {
    const files: string[] = [];
    const stream = seeded(7919);
    for (let i = 1; i <= 8; i += 1) {
      const out = path.join(dir, `v${i}.mp4`);
      execFileSync(FFMPEG, realClipVariantArgs(out, stream), { stdio: "ignore" });
      files.push(out);
    }
    const master = await hashesOf(REAL_CLIP_FIXTURE);
    const hs = await Promise.all(files.map(hashesOf));
    for (const h of hs) expect(h.length).toBeGreaterThanOrEqual(8);
    for (const h of hs) expect(isNearDuplicate(h, master)).toBe(false);
    for (let i = 0; i < hs.length; i += 1)
      for (let j = i + 1; j < hs.length; j += 1) expect(isNearDuplicate(hs[i]!, hs[j]!)).toBe(false);
  }, 120_000);
});
