import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ENVELOPE_TIMING, envelopeCaption } from "@/lib/envelope";
import { ENVELOPE_H, ENVELOPE_W } from "@/lib/envelope-layers";
import { envelopeArgs, renderEnvelope } from "@/lib/envelope-render";
import { ffmpegPath } from "@/lib/video-frames";

/**
 * Bruno 16/12: the enveloped picture keeps the uploaded source's orientation.
 * The source is asymmetric (red on the left, blue on the right) and constant, so the
 * first frame of the source is the orientation of every frame. The envelope's first
 * fully visible wave frame — after the opening cross-fade, before the lower third —
 * is compared with that frame and with the same frame reversed left to right.
 */
const caption = envelopeCaption({
  themeName: "Pool Ride",
  category: "OPEN",
  sex: "M",
  displayName: "Synthetic Surfer",
  spot: "Synthetic Pool",
});
const spec = { cover: { title: "Wave Pool Ride of the Week", week: 1, season: 2027 } };
const FIT = `scale=${ENVELOPE_W}:${ENVELOPE_H}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${ENVELOPE_W}:${ENVELOPE_H}:(ow-iw)/2:(oh-ih)/2:color=0x0B2E4F`;

function run(args: string[]): Uint8Array {
  const done = spawnSync(ffmpegPath(), args, { maxBuffer: 12 * 1024 * 1024 });
  if (done.status !== 0) throw new Error(done.stderr.toString());
  return new Uint8Array(done.stdout);
}

/** Left half red, right half blue, 16:9, every frame the same. */
function asymmetricSource(dir: string): string {
  const out = path.join(dir, "source.mp4");
  const done = spawnSync(ffmpegPath(), [
    "-hide_banner", "-loglevel", "error", "-y",
    "-f", "lavfi", "-i", "color=c=0xFF0000:s=320x360:r=30:d=2",
    "-f", "lavfi", "-i", "color=c=0x0000FF:s=320x360:r=30:d=2",
    "-filter_complex", "[0:v][1:v]hstack=inputs=2,format=yuv420p",
    "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p",
    out,
  ]);
  if (done.status !== 0) throw new Error(done.stderr.toString());
  return out;
}

function rgbFrame(file: string, at: string, vf?: string): Uint8Array {
  const args = ["-hide_banner", "-loglevel", "error", "-i", file, "-ss", at, "-frames:v", "1"];
  if (vf) args.push("-vf", vf);
  args.push("-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1");
  const frame = run(args);
  expect(frame.length).toBe(ENVELOPE_W * ENVELOPE_H * 3);
  return frame;
}

/** Left-right reversal of a decoded RGB frame. The comparison oracle, not an encoded clip. */
function hflipFrame(frame: Uint8Array): Uint8Array {
  const out = new Uint8Array(frame.length);
  for (let y = 0; y < ENVELOPE_H; y += 1) {
    for (let x = 0; x < ENVELOPE_W; x += 1) {
      const from = (y * ENVELOPE_W + x) * 3;
      const to = (y * ENVELOPE_W + (ENVELOPE_W - 1 - x)) * 3;
      out[to] = frame[from]!;
      out[to + 1] = frame[from + 1]!;
      out[to + 2] = frame[from + 2]!;
    }
  }
  return out;
}

/** Mean absolute channel difference inside one rectangle, away from the watermark and the caption. */
function mad(a: Uint8Array, b: Uint8Array, x0: number, y0: number, x1: number, y1: number): number {
  let sum = 0;
  let n = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const i = (y * ENVELOPE_W + x) * 3;
      for (let c = 0; c < 3; c += 1) sum += Math.abs(a[i + c]! - b[i + c]!);
      n += 3;
    }
  }
  return sum / n;
}

function channel(frame: Uint8Array, x0: number, y0: number, x1: number, y1: number, c: number): number {
  let sum = 0;
  let n = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      sum += frame[(y * ENVELOPE_W + x) * 3 + c]!;
      n += 1;
    }
  }
  return sum / n;
}

describe("the envelope keeps the uploaded source's orientation", () => {
  it("the filter that fits the wave does not mirror or turn it", () => {
    const args = envelopeArgs(
      { cover: "cover.png", source: "wave.bin", bug: "bug.png", back: "back.png", caption: "caption.png" },
      { duration: 2, fps: 30, hasAudio: false },
      "out.mp4",
    );
    const graph = args[args.indexOf("-filter_complex") + 1]!;
    const wave = graph.split(";").find((part) => part.startsWith("[1:v]"))!;
    expect(wave).toContain("force_original_aspect_ratio=decrease");
    expect(wave).not.toMatch(/\b(hflip|vflip|transpose|rotate)\b/);
    expect(graph).not.toMatch(/\b(hflip|vflip|transpose|rotate)\b/);
  });

  it("the first fully visible wave frame matches the source, not its mirror", async () => {
    const { introS, crossfadeS, lowerThirdInS } = ENVELOPE_TIMING;
    const fadeEnd = introS;
    const captionStart = introS - crossfadeS + lowerThirdInS;
    const at = ((fadeEnd + captionStart) / 2).toFixed(3);
    expect(Number(at)).toBeGreaterThan(fadeEnd);
    expect(Number(at)).toBeLessThan(captionStart);

    const dir = mkdtempSync(path.join(tmpdir(), "gsr-envelope-orientation-"));
    try {
      const source = asymmetricSource(dir);
      const rendered = await renderEnvelope(new Uint8Array(readFileSync(source)), caption, spec, { preset: "ultrafast" });
      const enveloped = path.join(dir, "enveloped.mp4");
      writeFileSync(enveloped, rendered.bytes);

      const sourceFrame = rgbFrame(source, "0", FIT);
      const mirrored = hflipFrame(sourceFrame);
      const waveFrame = rgbFrame(enveloped, at);

      // Clear of the top-right mark and the bottom-left caption, and of the centre seam.
      const boxes: [number, number, number, number][] = [
        [80, 220, 520, 500],
        [760, 220, 1200, 500],
      ];
      let same = 0;
      let mirror = 0;
      for (const box of boxes) {
        same += mad(waveFrame, sourceFrame, ...box);
        mirror += mad(waveFrame, mirrored, ...box);
      }
      expect(same, `same=${same.toFixed(1)} mirror=${mirror.toFixed(1)}`).toBeLessThan(40);
      expect(mirror, `same=${same.toFixed(1)} mirror=${mirror.toFixed(1)}`).toBeGreaterThan(80);
      expect(same).toBeLessThan(mirror);

      const leftRed = channel(waveFrame, 80, 220, 520, 500, 0);
      const leftBlue = channel(waveFrame, 80, 220, 520, 500, 2);
      const rightRed = channel(waveFrame, 760, 220, 1200, 500, 0);
      const rightBlue = channel(waveFrame, 760, 220, 1200, 500, 2);
      expect(leftRed).toBeGreaterThan(leftBlue + 40);
      expect(rightBlue).toBeGreaterThan(rightRed + 40);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);
});
