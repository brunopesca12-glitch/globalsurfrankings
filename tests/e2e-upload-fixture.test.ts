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

  it("never uses the unflipped picture and varies flip, crop and trim", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const args = realClipVariantArgs("/dev/null", seeded(seed));
      const vf = args[args.indexOf("-vf") + 1]!;
      expect(vf).toMatch(/^(hflip|vflip|hflip,vflip),crop=/);
      seen.add(args.join(" "));
    }
    expect(seen.size).toBeGreaterThan(30);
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
    for (let seed = 1; seed <= 6; seed += 1) {
      const out = path.join(dir, `v${seed}.mp4`);
      execFileSync(FFMPEG, realClipVariantArgs(out, seeded(seed * 7919)), { stdio: "ignore" });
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
