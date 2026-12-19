import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { envelopeCaption } from "@/lib/envelope";
import { athleteCaptionLayer, backCoverLayer, coverLayer, subRankingCardLayer } from "@/lib/envelope-layers";
import { SUB_CARD_S, envelopeArgs, envelopeDuration, renderEnvelope, subRankingCardFor } from "@/lib/envelope-render";
import { ffmpegPath } from "@/lib/video-frames";

/**
 * New envelope standard (Bruno 15/12, approved 14:37; Art. 32 as rewritten 15/12 15:00). Synthetic clips only,
 * Pool Ride · Men's Open caption. Sponsor names only here, as fixtures (VALTORA / ondara / HALDEN OPTICS).
 */
const caption = envelopeCaption({ themeName: "Pool Ride", category: "OPEN", sex: "M", displayName: "Synthetic Surfer", spot: "Synthetic Pool" });

/** Decodes a PNG to 1280×720 RGB through ffmpeg. */
function rgb(png: Buffer): Uint8Array {
  const done = spawnSync(ffmpegPath(), ["-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"], {
    input: png,
    maxBuffer: 64 * 1024 * 1024,
  });
  return new Uint8Array(done.stdout);
}

/** Mean absolute difference per channel between two frames inside a rectangle. */
function diff(a: Uint8Array, b: Uint8Array, x0: number, y0: number, x1: number, y1: number): number {
  let sum = 0;
  let n = 0;
  for (let y = y0; y < y1; y += 1)
    for (let x = x0; x < x1; x += 1) {
      const i = (y * 1280 + x) * 3;
      for (let c = 0; c < 3; c += 1) sum += Math.abs(a[i + c]! - b[i + c]!);
      n += 3;
    }
  return sum / n;
}

/** Share of pixels brighter than the ocean background inside a rectangle (text). */
function bright(a: Uint8Array, x0: number, y0: number, x1: number, y1: number): number {
  let hit = 0;
  let n = 0;
  for (let y = y0; y < y1; y += 1)
    for (let x = x0; x < x1; x += 1) {
      const i = (y * 1280 + x) * 3;
      if (a[i]! > 120 && a[i + 2]! > 120) hit += 1;
      n += 1;
    }
  return hit / n;
}

describe("cover layer", () => {
  it("two-line cover: line 2 'of the Week' is drawn, and the Modality Sponsor changes line 1 only", async () => {
    const plain = rgb(await coverLayer({ title: "Wave Pool Ride of the Week", week: 1, season: 2027 }));
    const sponsored = rgb(await coverLayer({ title: "ondara Wave Pool Ride of the Week", week: 1, season: 2027 }));
    // line 2 band (baseline ~440 at 720p)
    expect(bright(plain, 300, 380, 980, 450)).toBeGreaterThan(0.01);
    expect(diff(plain, sponsored, 300, 380, 980, 450)).toBeLessThan(0.5);
    // line 1 band differs with the sponsor
    expect(diff(plain, sponsored, 100, 270, 1180, 360)).toBeGreaterThan(1);
  });

  it("only the GSR watermark top-right: nothing top-left, and the week · season line is drawn", async () => {
    const cover = rgb(await coverLayer({ title: "Wave Pool Ride of the Week", week: 1, season: 2027 }));
    expect(bright(cover, 0, 0, 300, 130)).toBeLessThan(0.001);
    expect(bright(cover, 1050, 20, 1270, 120)).toBeGreaterThan(0.005);
    expect(bright(cover, 440, 490, 840, 520)).toBeGreaterThan(0.005);
  });
});

describe("back cover layer", () => {
  it("the 'presented by' subtitle appears only with a Leaderboard Sponsor", async () => {
    const plain = rgb(await backCoverLayer(null));
    const sponsored = rgb(await backCoverLayer("VALTORA"));
    const band: [number, number, number, number] = [380, 125, 900, 160];
    expect(bright(plain, ...band)).toBeLessThan(0.001);
    expect(bright(sponsored, ...band)).toBeGreaterThan(0.005);
    // title, tagline and domain unchanged
    expect(diff(plain, sponsored, 300, 40, 980, 115)).toBeLessThan(0.5);
    expect(diff(plain, sponsored, 200, 300, 1080, 380)).toBeLessThan(0.5);
  });
});

describe("wave caption", () => {
  it("athlete caption bottom-left, nothing top-left", async () => {
    const layer = rgb(await athleteCaptionLayer(caption));
    expect(bright(layer, 40, 620, 300, 680)).toBeGreaterThan(0.005);
    expect(bright(layer, 0, 0, 300, 130)).toBeLessThan(0.001);
  });
});

describe("sub-ranking card: only in the sub-ranking context and only with a sub-ranking sponsor (Art. 32)", () => {
  const sub = { name: "Pacific Line Surf Club", sponsor: "HALDEN OPTICS" };
  it("never on the main rankings, even with a sub-ranking sponsor", () => {
    expect(subRankingCardFor({ context: "main", sponsors: { subRanking: sub } })).toBeNull();
    expect(subRankingCardFor({ sponsors: { subRanking: sub } })).toBeNull();
  });
  it("not without a sub-ranking sponsor", () => {
    expect(subRankingCardFor({ context: "sub-ranking" })).toBeNull();
    expect(subRankingCardFor({ context: "sub-ranking", sponsors: { subRanking: { name: "Pacific Line Surf Club", sponsor: "" } } })).toBeNull();
  });
  it("in the sub-ranking context with its sponsor", () => {
    expect(subRankingCardFor({ context: "sub-ranking", sponsors: { subRanking: sub } })).toEqual(sub);
  });
  it("lasts at most 1.5 s and is appended after the back cover", () => {
    expect(SUB_CARD_S).toBeLessThanOrEqual(1.5);
    const files = { cover: "cover.png", source: "wave.bin", bug: "bug.png", back: "back.png", caption: "caption.png", subCard: "sub.png" };
    const args = envelopeArgs(files, { duration: 9, fps: 30, hasAudio: false }, "out.mp4");
    const graph = args[args.indexOf("-filter_complex") + 1]!;
    expect(args.join(" ")).toContain("-loop 1 -t 1.500 -framerate 30 -i sub.png");
    expect(args.indexOf("sub.png")).toBeGreaterThan(args.indexOf("back.png"));
    expect(graph).toContain("[v1][back]xfade");
    expect(graph).toContain("[v2][sub]xfade");
    expect(envelopeDuration(9, true)).toBeCloseTo(envelopeDuration(9) + 1.2, 5);
    const plain = envelopeArgs({ ...files, subCard: null }, { duration: 9, fps: 30, hasAudio: false }, "out.mp4");
    expect(plain.join(" ")).not.toContain("sub.png");
  });
});

describe("rendered timeline on a synthetic clip", () => {
  function synthetic(dir: string): Uint8Array {
    const out = path.join(dir, "synthetic.mp4");
    const done = spawnSync(ffmpegPath(), ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "color=c=0x3a6b8a:s=640x360:r=30:d=2", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", out]);
    if (done.status !== 0) throw new Error(String(done.stderr));
    return new Uint8Array(readFileSync(out));
  }
  function duration(dir: string, bytes: Uint8Array): number {
    const file = path.join(dir, "out.mp4");
    writeFileSync(file, bytes);
    const log = spawnSync(ffmpegPath(), ["-hide_banner", "-i", file]).stderr.toString();
    const m = /Duration: (\d+):(\d+):(\d+\.\d+)/.exec(log)!;
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  }

  it("the stored (main) envelope has no extra card even if a sub-ranking sponsor is passed; the sub-ranking context adds ≤1.5 s", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "gsr-envelope-standard-"));
    try {
      const wave = synthetic(dir);
      const sub = { name: "Pacific Line Surf Club", sponsor: "HALDEN OPTICS" };
      const cover = { title: "Wave Pool Ride of the Week", week: 1, season: 2027 };
      const main = await renderEnvelope(wave, caption, { cover, context: "main", sponsors: { subRanking: sub } }, { preset: "ultrafast" });
      const inSub = await renderEnvelope(wave, caption, { cover, context: "sub-ranking", sponsors: { subRanking: sub } }, { preset: "ultrafast" });
      const dMain = duration(dir, main.bytes);
      const dSub = duration(dir, inSub.bytes);
      expect(Math.abs(dMain - envelopeDuration(main.probe.duration))).toBeLessThan(0.15);
      expect(dSub - dMain).toBeGreaterThan(1.0);
      expect(dSub - dMain).toBeLessThanOrEqual(1.5);
      await subRankingCardLayer(sub);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);
});
