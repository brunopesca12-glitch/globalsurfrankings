import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { envelopeCaption } from "@/lib/envelope";
import { CLAIM_STALE_MS, envelopeClaim, envelopeNeeded } from "@/lib/envelope-job";
import { envelopeArgs, envelopeDuration, fpsExpr, probeFromFfmpegLog, renderEnvelope } from "@/lib/envelope-render";
import { ffmpegPath } from "@/lib/video-frames";

/**
 * Automatic envelope (Bruno 12/12 16:15): the pattern of render_art32_lt.py, rendered by the platform.
 * Synthetic clips only (ffmpeg lavfi), Pool Ride · Men's Open caption, no real person.
 */
const src = (file: string) => readFileSync(file, "utf8");
const caption = envelopeCaption({ themeName: "Pool Ride", category: "OPEN", sex: "M", displayName: "Synthetic Surfer", spot: "Synthetic Pool" });
const files = { cover: "cover.png", source: "wave.bin", bug: "bug.png", back: "back.png", caption: "caption.png" };
const spec = { cover: { title: "Wave Pool Ride of the Week", week: 1, season: 2027 } };

function synthetic(dir: string, seconds: number, opts: { audio: boolean; size?: string; rate?: string }): Uint8Array {
  const out = path.join(dir, "synthetic.mp4");
  const args = ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", `color=c=0x808080:s=${opts.size ?? "640x360"}:r=${opts.rate ?? "30000/1001"}:d=${seconds}`];
  if (opts.audio) args.push("-f", "lavfi", "-i", `sine=frequency=440:sample_rate=48000:duration=${seconds}`);
  args.push("-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p");
  if (opts.audio) args.push("-c:a", "aac");
  args.push(out);
  const done = spawnSync(ffmpegPath(), args);
  if (done.status !== 0) throw new Error(done.stderr.toString());
  return new Uint8Array(readFileSync(out));
}

/** One RGB frame of an MP4 at a time, scaled to 128×72. */
function frameAt(dir: string, video: Uint8Array, t: number): Uint8Array {
  const file = path.join(dir, "probe.mp4");
  writeFileSync(file, video);
  const done = spawnSync(ffmpegPath(), ["-hide_banner", "-loglevel", "error", "-ss", String(t), "-i", file, "-frames:v", "1", "-vf", "scale=128:72", "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"]);
  return new Uint8Array(done.stdout);
}

function meanRegion(frame: Uint8Array, x0: number, y0: number, x1: number, y1: number): [number, number, number] {
  const sum = [0, 0, 0];
  let n = 0;
  for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) {
    const i = (y * 128 + x) * 3;
    sum[0] += frame[i]!; sum[1] += frame[i + 1]!; sum[2] += frame[i + 2]!; n += 1;
  }
  return [sum[0]! / n, sum[1]! / n, sum[2]! / n];
}

function maxRegion(frame: Uint8Array, x0: number, y0: number, x1: number, y1: number): number {
  let max = 0;
  for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) max = Math.max(max, frame[(y * 128 + x) * 3]!);
  return max;
}

function probeOut(dir: string, video: Uint8Array) {
  const file = path.join(dir, "out.mp4");
  writeFileSync(file, video);
  const probe = spawnSync(ffmpegPath(), ["-hide_banner", "-i", file]).stderr.toString();
  const frames = spawnSync(ffmpegPath(), ["-hide_banner", "-i", file, "-map", "0:v:0", "-f", "null", "-"]).stderr.toString();
  const counts = [...frames.matchAll(/frame=\s*(\d+)/g)].map((match) => Number(match[1]));
  const count = counts.length > 0 ? counts[counts.length - 1]! : 0;
  return { probe: probeFromFfmpegLog(probe)!, frames: count, log: probe };
}

describe("envelope timeline (cover, the whole wave, back cover)", () => {
  it("1.5 s readable cover, the whole wave, 1.5 s readable back cover, 0.3 s cross-fades after the still cards", () => {
    const args = envelopeArgs(files, { duration: 12.5, fps: 29.97, hasAudio: true }, "out.mp4");
    const graph = args[args.indexOf("-filter_complex") + 1]!;
    expect(args.join(" ")).toContain("-loop 1 -t 1.800 -framerate 30000/1001 -i cover.png");
    expect(args.join(" ")).toContain("-loop 1 -t 1.800 -framerate 30000/1001 -i back.png");
    expect(args.join(" ")).toContain("-loop 1 -t 12.500 -framerate 30000/1001 -i bug.png");
    expect(graph).toContain("xfade=transition=fade:duration=0.3:offset=1.500");
    expect(graph).toContain("xfade=transition=fade:duration=0.3:offset=13.700");
    expect(graph).toContain("[m0][2:v]overlay=0:0");
    expect(envelopeDuration(12.5)).toBeCloseTo(15.5, 5);
    expect(args[args.indexOf("-t", args.indexOf("-map")) + 1]).toBe("15.500");
  });

  it("never cuts the wave: no trim, crop, seek or speed change on the source; it is fitted and padded, not cropped", () => {
    const args = envelopeArgs(files, { duration: 9, fps: 60, hasAudio: false }, "out.mp4");
    const graph = args[args.indexOf("-filter_complex") + 1]!;
    const wave = graph.split(";").find((part) => part.startsWith("[1:v]"))!;
    expect(wave).toContain("force_original_aspect_ratio=decrease");
    expect(wave).toContain("pad=1280:720");
    expect(graph).not.toMatch(/\b(trim|crop|setpts|select)=/);
    expect(args).not.toContain("-ss");
    expect(args).not.toContain("-to");
    // a clip with no sound gets silence; one with sound keeps its own, starting with the wave picture
    expect(graph).toContain("anullsrc");
    const withSound = envelopeArgs(files, { duration: 9, fps: 60, hasAudio: true }, "out.mp4");
    const soundGraph = withSound[withSound.indexOf("-filter_complex") + 1]!;
    // as in render_art32_lt.py: mapped from 0 s, no delay (it starts 0.7 s before the wave picture); padded so the closing stays
    expect(soundGraph).toContain("[1:a]aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:");
    expect(soundGraph).not.toContain("adelay");
  });

  it("the wave's sound starts 0.7 s before the wave picture (reference), and the closing card is kept", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "gsr-envelope-audio-"));
    try {
      const out = path.join(dir, "o.mp4");
      const src = path.join(dir, "s.mp4");
      // the sound is silent for 1 s, then a tone, so its start offset is measurable
      const made = spawnSync(ffmpegPath(), [
        "-hide_banner", "-loglevel", "error", "-y",
        "-f", "lavfi", "-i", "color=c=0x808080:s=640x360:r=30:d=3",
        "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000:duration=3",
        "-af", "adelay=1000:all=1", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-t", "3", src,
      ]);
      expect(made.status).toBe(0);
      const rendered = await renderEnvelope(new Uint8Array(readFileSync(src)), caption, spec, { preset: "ultrafast" });
      writeFileSync(out, rendered.bytes);
      const info = spawnSync(ffmpegPath(), ["-hide_banner", "-i", out]).stderr.toString();
      const m = /Duration: (\d+):(\d+):(\d+\.\d+)/.exec(info)!;
      const dur = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
      expect(Math.abs(dur - envelopeDuration(rendered.probe.duration))).toBeLessThan(0.15); // closing card kept
      // the tone starts at 1.0 s in the source: with the sound mapped from 0 s it starts at 1.0 s in the output, not at 1.7 s
      const raw = spawnSync(ffmpegPath(), ["-hide_banner", "-loglevel", "error", "-i", out, "-vn", "-ac", "1", "-ar", "8000", "-f", "s16le", "pipe:1"]).stdout;
      const samples = new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + Math.floor(raw.byteLength / 2) * 2));
      const first = samples.findIndex((v) => Math.abs(v) > 800);
      expect(first / 8000).toBeGreaterThan(0.95);
      expect(first / 8000).toBeLessThan(1.3);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);

  it("frame rates: NTSC rates as exact fractions, others as read", () => {
    expect(fpsExpr(29.97)).toBe("30000/1001");
    expect(fpsExpr(59.94)).toBe("60000/1001");
    expect(fpsExpr(23.98)).toBe("24000/1001");
    expect(fpsExpr(30)).toBe("30");
    expect(fpsExpr(25)).toBe("25");
  });
});

describe("one render per wave (claim in envelopedPath)", () => {
  it("needs a render with no path, never with an envelope, not while a fresh claim runs, again once the claim is stale", () => {
    const now = 1_765_000_000_000;
    expect(envelopeNeeded(null, now)).toBe(true);
    expect(envelopeNeeded("enveloped/e-abc.mp4", now)).toBe(false);
    expect(envelopeNeeded("enveloped/e-read15-abc.mp4", now)).toBe(false);
    expect(envelopeNeeded(envelopeClaim(now - 1000), now)).toBe(false);
    expect(envelopeNeeded(envelopeClaim(now - CLAIM_STALE_MS - 1), now)).toBe(true);
  });
});

describe("renderEnvelope on a synthetic clip (real ffmpeg-static)", () => {
  it("renders opening card, the full wave with the corner mark, closing card; keeps every frame and the sound", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "gsr-envelope-test-"));
    try {
      const wave = synthetic(dir, 4, { audio: true });
      const out = await renderEnvelope(wave, caption, spec, { preset: "ultrafast" });
      const info = probeOut(dir, out.bytes);
      expect(info.probe.hasAudio).toBe(true);
      expect(info.probe.duration).toBeGreaterThan(envelopeDuration(out.probe.duration) - 0.1);
      expect(info.probe.duration).toBeLessThan(envelopeDuration(out.probe.duration) + 0.1);
      expect(info.log).toContain("1280x720");
      // every source frame is in the output: opening + wave + closing at the wave's own rate, minus the two fades
      const rate = 30000 / 1001;
      expect(Math.abs(info.frames - Math.round(envelopeDuration(out.probe.duration) * rate))).toBeLessThanOrEqual(2);

      const opening = frameAt(dir, out.bytes, 0.3);
      const [r, g, b] = meanRegion(opening, 0, 0, 128, 20);
      expect(b).toBeGreaterThan(r + 15); // ocean blue card, not the grey wave
      expect(g).toBeLessThan(80);

      const mid = frameAt(dir, out.bytes, 1.8 + out.probe.duration / 2);
      const centre = meanRegion(mid, 54, 20, 74, 40);
      for (const channel of centre) expect(Math.abs(channel - 128)).toBeLessThan(8); // the wave picture itself is unchanged
      expect(maxRegion(mid, 104, 2, 126, 14)).toBeGreaterThan(150); // the GSR mark, top-right
      expect(maxRegion(mid, 2, 2, 24, 14)).toBeLessThan(138); // nothing top-left

      const closing = frameAt(dir, out.bytes, envelopeDuration(out.probe.duration) - 0.3);
      const [cr, , cb] = meanRegion(closing, 0, 0, 128, 20);
      expect(cb).toBeGreaterThan(cr + 15);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);

  it("a portrait clip with no sound is pillarboxed (not cropped) and gets silence", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "gsr-envelope-test-"));
    try {
      const wave = synthetic(dir, 2, { audio: false, size: "360x640", rate: "30" });
      const out = await renderEnvelope(wave, caption, spec, { preset: "ultrafast" });
      const info = probeOut(dir, out.bytes);
      expect(info.probe.hasAudio).toBe(true);
      const mid = frameAt(dir, out.bytes, 2.0);
      const [r, , b] = meanRegion(mid, 0, 30, 20, 50); // the pad beside the wave is GSR ocean
      expect(b).toBeGreaterThan(r + 15);
      for (const channel of meanRegion(mid, 60, 30, 68, 40)) expect(Math.abs(channel - 128)).toBeLessThan(8);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);
});

describe("wiring: automatic, after the response, judges untouched", () => {
  it("the upload schedules the envelope only for a cleared wave, after the transaction, and never renders inline", () => {
    const action = src("app/actions/entry.ts");
    expect(action).toContain('if (reviewStatus === "CLEAR") clearedEntryId = created.id;');
    expect(action).toContain("scheduleEnvelope(clearedEntryId);");
    expect(action.indexOf("scheduleEnvelope(clearedEntryId)")).toBeLessThan(action.indexOf('redirect(keepPtPath("/my-waves", locale))'));
    expect(action).not.toContain("renderEnvelope");
    expect(src("lib/envelope-job.ts")).toContain("after(async () => {");
  });

  it("the desk clearing a held wave schedules it too, and My Waves retries a missing one", () => {
    const review = src("app/actions/review.ts");
    const clear = review.slice(review.indexOf("export async function clearReview"), review.indexOf("export async function dismissFlag"));
    expect(clear).toContain("scheduleEnvelope(entryId);");
    const page = src("app/my-waves/page.tsx");
    expect(page).toContain("envelopeNeeded(row.envelopedPath, now)");
    expect(page).toContain("export const maxDuration = 300;");
  });

  it("each function that may render ships ffmpeg and the envelope assets (next.config.ts, not vercel.json)", () => {
    const config = src("next.config.ts");
    for (const route of ["/enter", "/pt/enter", "/my-waves", "/pt/my-waves", "/admin/review", "/api/admin/re-envelope"]) {
      expect(config).toContain(`"${route}": ["./node_modules/ffmpeg-static/ffmpeg", "./assets/envelope/**/*"]`);
    }
    expect(src("vercel.json")).not.toMatch(/functions|maxDuration/);
  });

  it("no judge-facing file reads the envelope", () => {
    for (const file of ["lib/judge-video.ts", "app/judge/media/[ballotId]/drawn/route.ts", "app/judge/ballot/page.tsx", "lib/judge-queue.ts"]) {
      let text = "";
      try {
        text = src(file);
      } catch {
        continue;
      }
      expect(text, file).not.toMatch(/envelope-job|envelope-render|envelopedPath|\/enveloped/);
    }
  });

  it("erasure and desk removal delete the rendered envelope with the wave (it carries the surfer's name)", async () => {
    const { footageBlobTargets } = await import("@/lib/erasure");
    expect(
      footageBlobTargets([{ videoUrl: "/media/entries/e1", media: { blobPath: "entries/a.mp4", envelopedPath: "enveloped/e1-x.mp4" }, privateFootage: null }]),
    ).toEqual(["entries/a.mp4", "enveloped/e1-x.mp4"]);
    expect(footageBlobTargets([{ videoUrl: "/media/entries/e1", media: { blobPath: "entries/a.mp4", envelopedPath: "rendering:0000000000001" } }])).toEqual(["entries/a.mp4"]);
  });
});
