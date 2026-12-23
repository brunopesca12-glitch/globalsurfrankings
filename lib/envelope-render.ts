import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { ENVELOPE_TIMING, type EnvelopeCaption } from "@/lib/envelope";
import {
  ENVELOPE_ASSET_DIR,
  ENVELOPE_H,
  ENVELOPE_W,
  athleteCaptionLayer,
  backCoverLayer,
  coverLayer,
  subRankingCardLayer,
  type EnvelopeCover,
  type EnvelopeSponsors,
} from "@/lib/envelope-layers";
import { ffmpegPath, parseDuration, parseFrameRate } from "@/lib/video-frames";

/**
 * Renders the GSR envelope on the platform (Bruno 12/12 16:15), in the new standard (Bruno 15/12, approved 14:37;
 * Art. 32 as rewritten 15/12 15:00):
 *   cover (column-2 week name, WEEK n · SEASON yyyy, GSR watermark top-right) → the whole wave, uncut, with the GSR
 *   watermark top-right and the athlete caption bottom-left, no sponsor mark → back cover (Global Surf Rankings,
 *   "presented by" subtitle only with a Leaderboard Sponsor, "The best wave wins.", gsr.surf).
 *   Only in the sub-ranking context, and only with a sub-ranking sponsor: the extra card "[Sub-ranking] by [brand]",
 *   1.5 s, after the back cover (Art. 32).
 * Cover and back cover stay fully readable for 1.5 s; the 0.3 s cross-fade sits after that still time.
 * Every frame of the wave is kept, at its own frame rate; it is scaled to fit 1280×720 and padded, never cropped.
 * Audio, as in the reference (Kai 12/12 16:49): the wave's own sound is mapped from 0 s, so it starts during the
 * cover fade. The sound is padded with silence to the full length. A new publication with human voice, or an
 * uncertain voice reading, is rendered fully mute. Sea-only audio stays. The stored original is not changed.
 */
export type EnvelopeProbe = { duration: number; fps: number; hasAudio: boolean };

export type EnvelopeRenderOptions = { timeoutMs?: number; preset?: string; muteAudio?: boolean };

export function probeFromFfmpegLog(stderr: string): EnvelopeProbe | null {
  const duration = parseDuration(stderr);
  if (!duration) return null;
  return { duration, fps: parseFrameRate(stderr), hasAudio: /Stream #\d+:\d+[^\n]*: Audio:/.test(stderr) };
}

export type EnvelopeInputs = { cover: string; source: string; bug: string; back: string; caption: string; subCard?: string | null };

/** ffmpeg rate for the wave: the NTSC rates as exact fractions (29.97 -> 30000/1001), so no frame is dropped or doubled. */
export function fpsExpr(fps: number): string {
  for (const base of [24, 30, 48, 60, 120, 240]) {
    if (Math.abs(fps - (base * 1000) / 1001) < 0.011) return `${base * 1000}/1001`;
  }
  return String(Math.round(fps * 1000) / 1000);
}

/** Extra card length, seconds: 1.5 s (Art. 32). */
export const SUB_CARD_S = 1.5;

/** Output length: cover + wave + back cover (+ extra card), minus the cross-fades. */
export function envelopeDuration(waveSeconds: number, withSubCard = false): number {
  const { introS, outroS, crossfadeS } = ENVELOPE_TIMING;
  return introS + waveSeconds + outroS - 2 * crossfadeS + (withSubCard ? SUB_CARD_S - crossfadeS : 0);
}

/** Where the envelope is shown. The extra card exists only inside a sponsored sub-ranking (Art. 32). */
export type EnvelopeContext = "main" | "sub-ranking";

export type EnvelopeRenderSpec = {
  cover: EnvelopeCover;
  sponsors?: EnvelopeSponsors;
  context?: EnvelopeContext;
};

/** The extra card is rendered only in the sub-ranking context and only when a sub-ranking sponsor exists. */
export function subRankingCardFor(spec: Pick<EnvelopeRenderSpec, "sponsors" | "context">): { name: string; sponsor: string } | null {
  if (spec.context !== "sub-ranking") return null;
  const card = spec.sponsors?.subRanking;
  if (!card) return null;
  const name = card.name.replace(/\s+/g, " ").trim();
  const sponsor = card.sponsor.replace(/\s+/g, " ").trim();
  return name && sponsor ? { name, sponsor } : null;
}

/** The ffmpeg arguments, pure so the tests can read the pattern. */
export function envelopeArgs(files: EnvelopeInputs, probe: EnvelopeProbe, output: string, preset = "veryfast", muteAudio = false): string[] {
  const { introS, outroS, crossfadeS: xf, lowerThirdInS, lowerThirdOutS } = ENVELOPE_TIMING;
  const D = probe.duration;
  const fps = fpsExpr(probe.fps);
  const withSub = Boolean(files.subCard);
  const total = envelopeDuration(D, withSub);
  const W = ENVELOPE_W;
  const H = ENVELOPE_H;
  const norm = `fps=${fps},format=yuv420p,setsar=1,settb=AVTB`;
  const off1 = introS - xf;
  const off2 = off1 + D - xf;
  const off3 = off2 + outroS - xf;
  const graph = [
    `[0:v]${norm}[cover]`,
    `[3:v]${norm}[back]`,
    `[1:v]scale=${W}:${H}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=0x0B2E4F,setsar=1,fps=${fps},format=rgba[m0]`,
    `[4:v]format=rgba,fade=t=in:st=${lowerThirdInS}:d=0.45:alpha=1,fade=t=out:st=${lowerThirdOutS}:d=0.5:alpha=1[ltf]`,
    "[m0][2:v]overlay=0:0:format=auto[m1]",
    "[m1][ltf]overlay=0:0:format=auto,format=yuv420p,settb=AVTB[main]",
    `[cover][main]xfade=transition=fade:duration=${xf}:offset=${off1.toFixed(3)}[v1]`,
    withSub
      ? `[v1][back]xfade=transition=fade:duration=${xf}:offset=${off2.toFixed(3)}[v2]`
      : `[v1][back]xfade=transition=fade:duration=${xf}:offset=${off2.toFixed(3)},format=yuv420p[v]`,
  ];
  if (withSub) {
    graph.push(`[5:v]${norm}[sub]`);
    graph.push(`[v2][sub]xfade=transition=fade:duration=${xf}:offset=${off3.toFixed(3)},format=yuv420p[v]`);
  }
  graph.push(
    probe.hasAudio && !muteAudio
      ? `[1:a]aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:${total.toFixed(3)}[a]`
      : `anullsrc=r=48000:cl=stereo,atrim=0:${total.toFixed(3)}[a]`,
  );
  const loop = (seconds: number, file: string) => ["-loop", "1", "-t", seconds.toFixed(3), "-framerate", fps, "-i", file];
  return [
    "-hide_banner", "-y", "-loglevel", "error",
    ...loop(introS, files.cover),
    "-i", files.source,
    ...loop(D, files.bug),
    ...loop(outroS, files.back),
    ...loop(D, files.caption),
    ...(withSub ? loop(SUB_CARD_S, files.subCard!) : []),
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
  source: Uint8Array | { url: string },
  caption: EnvelopeCaption,
  spec: EnvelopeRenderSpec,
  options: EnvelopeRenderOptions = {},
): Promise<{ bytes: Uint8Array; probe: EnvelopeProbe; ms: number }> {
  const started = Date.now();
  const dir = await mkdtemp(path.join(tmpdir(), "gsr-envelope-"));
  try {
    const fromUrl = !(source instanceof Uint8Array);
    const files: EnvelopeInputs = {
      cover: path.join(dir, "cover.png"),
      back: path.join(dir, "back.png"),
      bug: path.join(ENVELOPE_ASSET_DIR, "bug.png"),
      caption: path.join(dir, "caption.png"),
      source: fromUrl ? source.url : path.join(dir, "wave.bin"),
      subCard: null,
    };
    if (!fromUrl) await writeFile(files.source, source);
    const probed = await run(ffmpegPath(), ["-hide_banner", "-i", files.source], 15_000);
    const probe = probeFromFfmpegLog(probed.stderr);
    if (!probe) throw new EnvelopeRenderError("probe");
    const card = subRankingCardFor(spec);
    try {
      const [cover, back, athlete, sub] = await Promise.all([
        coverLayer(spec.cover),
        backCoverLayer(spec.sponsors?.leaderboardSponsor),
        athleteCaptionLayer(caption),
        card ? subRankingCardLayer(card) : Promise.resolve(null),
      ]);
      await Promise.all([writeFile(files.cover, cover), writeFile(files.back, back), writeFile(files.caption, athlete)]);
      if (sub) {
        files.subCard = path.join(dir, "sub-card.png");
        await writeFile(files.subCard, sub);
      }
    } catch {
      throw new EnvelopeRenderError("layers");
    }
    const output = path.join(dir, "enveloped.mp4");
    const done = await run(ffmpegPath(), envelopeArgs(files, probe, output, options.preset, options.muteAudio === true), options.timeoutMs ?? 240_000);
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
