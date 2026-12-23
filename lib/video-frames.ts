import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import ffmpegStatic from "ffmpeg-static";
import { dHashFromGray } from "@/lib/perceptual-hash";
import type { DenseHashes } from "@/lib/wave-match";

const FRAME_COUNT = 12;
/**
 * Stills sampled for the vision check. 16 covered a 25 s clip (about one still every 1.7 s).
 * A 60 s clip keeps that spacing, so a short tube is less likely to fall between samples.
 * Hashes stay at FRAME_COUNT.
 */
export const VISION_SAMPLE_COUNT = 40;
export const HASH_FRAME_COUNT = FRAME_COUNT;
const GRAY_WIDTH = 9;
const GRAY_HEIGHT = 8;
const GRAY_BYTES = GRAY_WIDTH * GRAY_HEIGHT;

export class FrameSampleError extends Error {
  constructor(readonly reason: "missing-ffmpeg" | "unreadable") {
    super(reason);
  }
}

export function parseDuration(stderr: string): number | null {
  const match = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(stderr);
  if (!match) return null;
  const duration = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
  return Number.isFinite(duration) && duration > 0 ? duration : null;
}

export function parseFrameRate(stderr: string): number {
  const match = /(\d+(?:\.\d+)?)\s+fps/.exec(stderr);
  const rate = match ? Number(match[1]) : 30;
  return Number.isFinite(rate) && rate > 1 && rate < 1000 ? rate : 30;
}

/** Times spread across the clip, in seconds, staying off the very edges. */
export function sampleTimes(durationSeconds: number, count = FRAME_COUNT): number[] {
  const duration = Number.isFinite(durationSeconds) && durationSeconds > 0.2 ? durationSeconds : 2;
  const pad = Math.min(0.12, duration * 0.08);
  const start = pad;
  const end = Math.max(start, duration - pad);
  if (count <= 1) return [Math.round(start * 1000) / 1000];
  const times: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const time = start + ((end - start) * i) / (count - 1);
    times.push(Math.round(time * 1000) / 1000);
  }
  return times;
}

export function splitJpegs(buffer: Buffer): Buffer[] {
  const frames: Buffer[] = [];
  let start = -1;
  for (let i = 0; i < buffer.length - 1; i += 1) {
    if (buffer[i] === 0xff && buffer[i + 1] === 0xd8) start = i;
    if (start >= 0 && buffer[i] === 0xff && buffer[i + 1] === 0xd9) {
      frames.push(Buffer.from(buffer.subarray(start, i + 2)));
      start = -1;
      i += 1;
    }
  }
  return frames;
}

export function pickEvenly<T>(items: readonly T[], count: number): T[] {
  if (items.length <= count) return [...items];
  const picked: T[] = [];
  for (let i = 0; i < count; i += 1) {
    const index = Math.round((i * (items.length - 1)) / (count - 1));
    picked.push(items[index]!);
  }
  return picked;
}

export function ffmpegPath(): string {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  if (typeof ffmpegStatic === "string" && ffmpegStatic.length > 0) return ffmpegStatic;
  return "ffmpeg";
}

function run(binary: string, args: string[], timeoutMs: number): Promise<{ code: number; stdout: Buffer; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, { stdio: ["ignore", "pipe", "pipe"] });
    const out: Buffer[] = [];
    let err = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new FrameSampleError("unreadable"));
    }, timeoutMs);
    child.stdout.on("data", (chunk: Buffer) => out.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => {
      err += chunk.toString();
      if (err.length > 8000) err = err.slice(-8000);
    });
    child.on("error", (error: NodeJS.ErrnoException) => {
      clearTimeout(timer);
      reject(new FrameSampleError(error.code === "ENOENT" ? "missing-ffmpeg" : "unreadable"));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? 1, stdout: Buffer.concat(out), stderr: err });
    });
  });
}

/** Frames hashed for the picture match. 60 fps for the 60 s cap is 3600; 20% spare matches the old 1800/1500 margin. */
export const DENSE_MAX_FRAMES = 4320;

/**
 * Windows of the frame the upload is also hashed in, for a crop that is not the stored 70% center.
 * Each is a fraction of the upload's own frame. A stored 70% center crop is looked for inside them:
 * a 78-88% center crop of the original shows it as the middle of its frame, and a corner crop
 * of 85% shows it in the opposite corner.
 */
export const DENSE_ZOOMS: readonly { name: string; filter: string }[] = [
  { name: "c78", filter: "crop=iw*0.78:ih*0.78" },
  { name: "c82", filter: "crop=iw*0.82:ih*0.82" },
  { name: "c88", filter: "crop=iw*0.88:ih*0.88" },
  { name: "tl", filter: "crop=iw*0.82:ih*0.82:0:0" },
  { name: "tr", filter: "crop=iw*0.82:ih*0.82:iw*0.18:0" },
  { name: "bl", filter: "crop=iw*0.82:ih*0.82:0:ih*0.18" },
  { name: "br", filter: "crop=iw*0.82:ih*0.82:iw*0.18:ih*0.18" },
];

const LAYERS = 2 + DENSE_ZOOMS.length;
const STACK_BYTES = GRAY_BYTES * LAYERS * 2;

export function denseFromRaw(buffer: Buffer): DenseHashes {
  const out = {
    full: [] as string[],
    center: [] as string[],
    fullFlipped: [] as string[],
    centerFlipped: [] as string[],
    zooms: DENSE_ZOOMS.map(() => [] as string[]),
    zoomsFlipped: DENSE_ZOOMS.map(() => [] as string[]),
  };
  for (let offset = 0; offset + STACK_BYTES <= buffer.length; offset += STACK_BYTES) {
    const at = (layer: number) =>
      dHashFromGray(buffer.subarray(offset + layer * GRAY_BYTES, offset + (layer + 1) * GRAY_BYTES), GRAY_WIDTH, GRAY_HEIGHT);
    out.full.push(at(0));
    out.center.push(at(1));
    out.zooms.forEach((list, z) => list.push(at(2 + z)));
    out.fullFlipped.push(at(LAYERS));
    out.centerFlipped.push(at(LAYERS + 1));
    out.zoomsFlipped.forEach((list, z) => list.push(at(LAYERS + 2 + z)));
  }
  return out;
}

export type SampledFrames = {
  hashes: string[];
  /** Every frame, both orientations. Used to match the picture; never stored. */
  dense: DenseHashes;
  jpegs: Buffer[];
  duration: number | null;
  /** ffmpeg's probe log, used to read capture date, device, and GPS. */
  probeText: string;
};

export async function sampleFrames(bytes: Uint8Array): Promise<SampledFrames> {
  return sampleFramesFromInput({ kind: "bytes", bytes });
}

export type FrameInput = { kind: "bytes"; bytes: Uint8Array } | { kind: "path"; path: string } | { kind: "url"; url: string };

/** Sample from bytes, a local file, or a signed URL. A URL keeps a large original off /tmp. */
export async function sampleFramesFromInput(source: FrameInput): Promise<SampledFrames> {
  const dir = await mkdtemp(path.join(tmpdir(), "gsr-wave-"));
  const input = source.kind === "bytes" ? path.join(dir, "wave.bin") : source.kind === "path" ? source.path : source.url;
  const binary = ffmpegPath();
  try {
    if (source.kind === "bytes") await writeFile(input, source.bytes);
    const probe = await run(binary, ["-hide_banner", "-i", input], 15_000);
    const duration = parseDuration(probe.stderr);
    if (!duration) throw new FrameSampleError("unreadable");
    const rate = parseFrameRate(probe.stderr);
    const selects = sampleTimes(duration, VISION_SAMPLE_COUNT)
      .map((time) => Math.max(0, Math.round(time * rate)))
      .map((frame) => `eq(n\\,${frame})`)
      .join("+");
    const select = `select='${selects}'`;
    // One pass over every frame, in both orientations: whole, center-cropped, and the zoom windows
    // (DENSE_ZOOMS), each scaled to 9x8 and stacked in one picture. The stored hashes are the frames
    // at the sample times, as before. The rest is what an upload is matched with (lib/wave-match.ts).
    const small = `scale=${GRAY_WIDTH}:${GRAY_HEIGHT},format=gray`;
    const windows = ["", "crop=iw*0.7:ih*0.7", ...DENSE_ZOOMS.map((zoom) => zoom.filter)];
    const count = windows.length * 2;
    const branches: string[] = [];
    const labels: string[] = [];
    for (let flip = 0; flip < 2; flip += 1) {
      windows.forEach((window, w) => {
        const n = flip * windows.length + w;
        const chain = [flip ? "hflip" : "", window, small].filter(Boolean).join(",");
        branches.push(`[s${n}]${chain}[o${n}]`);
        labels.push(`[o${n}]`);
      });
    }
    const graph = `[0:v]split=${count}${labels.map((_, n) => `[s${n}]`).join("")};${branches.join(";")};${labels.join("")}vstack=inputs=${count}[out]`;
    const dense = await run(
      binary,
      ["-hide_banner", "-i", input, "-an", "-filter_complex", graph, "-map", "[out]", "-frames:v", String(DENSE_MAX_FRAMES), "-vsync", "passthrough", "-f", "rawvideo", "pipe:1"],
      90_000,
    );
    const layers = denseFromRaw(dense.stdout);
    const jpeg = await run(
      binary,
      ["-hide_banner", "-i", input, "-an", "-vf", `${select},scale=480:-2`, "-vsync", "vfr", "-f", "image2pipe", "-vcodec", "mjpeg", "pipe:1"],
      45_000,
    );
    if (layers.full.length === 0) throw new FrameSampleError("unreadable");
    const at = sampleTimes(duration).map((time) => Math.min(layers.full.length - 1, Math.max(0, Math.round(time * rate))));
    const pick = (list: readonly string[]) => [...new Set(at)].map((index) => list[index]!);
    const hashes = [...pick(layers.full), ...pick(layers.center)];
    return { hashes, dense: layers, jpegs: splitJpegs(jpeg.stdout), duration, probeText: probe.stderr };
  } catch (error) {
    if (error instanceof FrameSampleError) throw error;
    throw new FrameSampleError("unreadable");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function readVideoFile(filePath: string): Promise<Uint8Array> {
  const bytes = await readFile(filePath);
  return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}
