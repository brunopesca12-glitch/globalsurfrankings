import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { ENVELOPE_TIMING, type EnvelopeCaption } from "@/lib/envelope";
import { ENVELOPE_ASSET_DIR, ENVELOPE_H, ENVELOPE_W, lowerThirdLayer, openingTitleLayer } from "@/lib/envelope-layers";
import { ffmpegPath, parseDuration, parseFrameRate } from "@/lib/video-frames";

/**
 * Renders the GSR envelope on the platform (Bruno 12/12 16:15), with the approved pattern of
 * auditoria/2026-12-08-envelope/render_art32_lt.py, unchanged:
 *   1.0 s opening card (GSR mark + modality · division) → the whole wave, uncut, with the small GSR mark top-right
 *   and the lower third (division · name · spot) → 1.5 s closing card; 0.3 s cross-fades.
 * Every frame of the wave is kept, at its own frame rate; it is scaled to fit 1280×720 and padded, never cropped.
 * Audio, as in the reference (Kai 12/12 16:49): the wave's own sound is mapped from 0 s, so it starts 0.7 s before the
 * wave picture (the 0.7 s where the opening card is still fading). The one difference: the reference ended the file
 * with -shortest, which cut the closing card off at the end of the sound; here the sound is padded with silence
 * to the full length so the 1.5 s closing stays.
 */
export type EnvelopeProbe = { duration: number; fps: number; hasAudio: boolean };

export function probeFromFfmpegLog(stderr: string): EnvelopeProbe | null {
  const duration = parseDuration(stderr);
  if (!duration) return null;
  return { duration, fps: parseFrameRate(stderr), hasAudio: /Stream #\d+:\d+[^\n]*: Audio:/.test(stderr) };
}

export type EnvelopeInputs = { introBase: string; title: string; source: string; bug: string; outro: string; lowerThird: string };

/** ffmpeg rate for the wave: the NTSC rates as exact fractions (29.97 -> 30000/1001), so no frame is dropped or doubled. */
export function fpsExpr(fps: number): string {
  for (const base of [24, 30, 48, 60, 120, 240]) {
    if (Math.abs(fps - (base * 1000) / 1001) < 0.011) return `${base * 1000}/1001`;
  }
  return String(Math.round(fps * 1000) / 1000);
}

/** Output length: opening + wave + closing, minus the two cross-fades. */
export function envelopeDuration(waveSeconds: number): number {
  const { introS, outroS, crossfadeS } = ENVELOPE_TIMING;
  return introS + waveSeconds + outroS - 2 * crossfadeS;
}

/** The ffmpeg arguments, pure so the tests can read the pattern. */
export function envelopeArgs(files: EnvelopeInputs, probe: EnvelopeProbe, output: string, preset = "veryfast"): string[] {
  const { introS, outroS, crossfadeS: xf, lowerThirdInS, lowerThirdOutS } = ENVELOPE_TIMING;
  const D = probe.duration;
  const fps = fpsExpr(probe.fps);
  const total = envelopeDuration(D);
  const W = ENVELOPE_W;
  const H = ENVELOPE_H;
  const norm = `fps=${fps},format=yuv420p,setsar=1,settb=AVTB`;
  const off1 = introS - xf;
  const off2 = off1 + D - xf;
  const graph = [
    `[0:v][1:v]overlay=0:0:format=auto,${norm}[intro]`,
    `[4:v]${norm}[outro]`,
    `[2:v]scale=${W}:${H}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=0x0B2E4F,setsar=1,fps=${fps},format=rgba[m0]`,
    `[5:v]format=rgba,fade=t=in:st=${lowerThirdInS}:d=0.45:alpha=1,fade=t=out:st=${lowerThirdOutS}:d=0.5:alpha=1[ltf]`,
    "[m0][3:v]overlay=0:0:format=auto[m1]",
    "[m1][ltf]overlay=0:0:format=auto,format=yuv420p,settb=AVTB[main]",
    `[intro][main]xfade=transition=fade:duration=${xf}:offset=${off1.toFixed(3)}[v1]`,
    `[v1][outro]xfade=transition=fade:duration=${xf}:offset=${off2.toFixed(3)},format=yuv420p[v]`,
    probe.hasAudio
      ? `[2:a]aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:${total.toFixed(3)}[a]`
      : `anullsrc=r=48000:cl=stereo,atrim=0:${total.toFixed(3)}[a]`,
  ];
  const loop = (seconds: number, file: string) => ["-loop", "1", "-t", seconds.toFixed(3), "-framerate", fps, "-i", file];
  return [
    "-hide_banner", "-y", "-loglevel", "error",
    ...loop(introS, files.introBase),
    ...loop(introS, files.title),
    "-i", files.source,
    ...loop(D, files.bug),
    ...loop(outroS, files.outro),
    ...loop(D, files.lowerThird),
    "-filter_complex", graph.join(";"),
    "-map", "[v]", "-map", "[a]",
    "-t", total.toFixed(3),
    "-c:v", "libx264", "-preset", preset, "-crf", "20", "-profile:v", "high",
    "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
    "-c:a", "aac", "-b:a", "192k",
    "-map_metadata", "-1",
    "-movflags", "+faststart",
    output,
  ];
}

function run(binary: string, args: string[], timeoutMs: number): Promise<{ code: number; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(binary, args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      resolve({ code: 124, stderr: stderr + "\ntimeout" });
    }, timeoutMs);
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
      if (stderr.length > 8000) stderr = stderr.slice(-8000);
    });
    child.on("error", () => {
      clearTimeout(timer);
      resolve({ code: 127, stderr });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? 1, stderr });
    });
  });
}

export class EnvelopeRenderError extends Error {
  constructor(readonly step: "probe" | "layers" | "ffmpeg" | "output") {
    super(`envelope render failed at ${step}`);
    this.name = "EnvelopeRenderError";
  }
}

/** Renders the envelope of one wave. The source bytes are the stored public remux (never altered in place). */
export async function renderEnvelope(
  source: Uint8Array,
  caption: EnvelopeCaption,
  options: { timeoutMs?: number; preset?: string } = {},
): Promise<{ bytes: Uint8Array; probe: EnvelopeProbe; ms: number }> {
  const started = Date.now();
  const dir = await mkdtemp(path.join(tmpdir(), "gsr-envelope-"));
  try {
    const files: EnvelopeInputs = {
      introBase: path.join(ENVELOPE_ASSET_DIR, "intro-base.png"),
      bug: path.join(ENVELOPE_ASSET_DIR, "bug.png"),
      outro: path.join(ENVELOPE_ASSET_DIR, "outro.png"),
      title: path.join(dir, "title.png"),
      lowerThird: path.join(dir, "lower-third.png"),
      source: path.join(dir, "wave.bin"),
    };
    await writeFile(files.source, source);
    const probed = await run(ffmpegPath(), ["-hide_banner", "-i", files.source], 15_000);
    const probe = probeFromFfmpegLog(probed.stderr);
    if (!probe) throw new EnvelopeRenderError("probe");
    try {
      const [title, lowerThird] = await Promise.all([openingTitleLayer(caption), lowerThirdLayer(caption)]);
      await Promise.all([writeFile(files.title, title), writeFile(files.lowerThird, lowerThird)]);
    } catch {
      throw new EnvelopeRenderError("layers");
    }
    const output = path.join(dir, "enveloped.mp4");
    const done = await run(ffmpegPath(), envelopeArgs(files, probe, output, options.preset), options.timeoutMs ?? 200_000);
    if (done.code !== 0) {
      console.error(`gsr-envelope-ffmpeg code=${done.code} ${done.stderr.replace(/\s+/g, " ").slice(-400)}`);
      throw new EnvelopeRenderError("ffmpeg");
    }
    const bytes = await readFile(output).catch(() => null);
    if (!bytes || bytes.byteLength < 1024) throw new EnvelopeRenderError("output");
    return { bytes: new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength), probe, ms: Date.now() - started };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
