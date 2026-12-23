import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { ffmpegPath } from "@/lib/video-frames";

/**
 * Publication audio (Bruno 23/12/2026). Applies only when a new envelope is rendered.
 * Sea-only audio stays. Human voice, or an uncertain reading, mutes the published envelope in full.
 * The stored original is never rewritten. Waves that already have a current envelope are not re-rendered for this rule.
 *
 * Detection, and its limits:
 * - ffmpeg decodes the soundtrack to 16 kHz mono PCM.
 * - 20 ms frames are scored for a stable pitch in the speech range (80–350 Hz), moderate zero-crossing,
 *   and energy above the clip's own noise floor.
 * - Broadband sound with no stable pitch is treated as sea.
 * - Wind, a crowd, music, or a shout can look like voice or like sea. If the soundtrack cannot be read,
 *   or the score sits between the two, the published video is muted: a filmmaker talking over the wave
 *   blocks commercial use.
 * - This is not a speech-to-text model. It does not know words, language, or who is speaking.
 */

export const PUBLISHED_AUDIO_KEEP_IDS = ["cmxgv630l0001mj028giwrgi3"] as const;

/** Waves created before this instant keep the playback they already had. */
export const NEW_PUBLICATION_AUDIO_FROM = new Date("2026-12-23T16:00:00.000Z");

export function isNewPublication(entryId: string, createdAt: Date | string | null | undefined): boolean {
  if (publishedAudioMustStay(entryId)) return false;
  if (!createdAt) return false;
  const at = typeof createdAt === "string" ? new Date(createdAt) : createdAt;
  return Number.isFinite(at.getTime()) && at.getTime() >= NEW_PUBLICATION_AUDIO_FROM.getTime();
}

/** Public pages must not play the voiced original of a new wave whose envelope is still pending. */
export function publicOriginalAllowed(input: {
  entryId: string;
  createdAt: Date | string | null | undefined;
  enveloped: boolean;
  owner?: boolean;
}): boolean {
  if (input.enveloped) return true;
  if (input.owner) return true;
  if (publishedAudioMustStay(input.entryId)) return true;
  return !isNewPublication(input.entryId, input.createdAt);
}

export type AudioVerdict = "sea" | "voice" | "uncertain" | "silent" | "none";

export function publishedAudioMustStay(entryId: string): boolean {
  return (PUBLISHED_AUDIO_KEEP_IDS as readonly string[]).includes(entryId);
}

/** Mute the published envelope unless the reading is clearly sea, silence, or no soundtrack. */
export function shouldMutePublishedAudio(verdict: AudioVerdict): boolean {
  return verdict === "voice" || verdict === "uncertain";
}

const SAMPLE_RATE = 16_000;
const FRAME = 320; // 20 ms

function runPcm(input: string, timeoutMs: number): Promise<Buffer | null> {
  return new Promise((resolve) => {
    const child = spawn(
      ffmpegPath(),
      ["-hide_banner", "-loglevel", "error", "-i", input, "-vn", "-ac", "1", "-ar", String(SAMPLE_RATE), "-f", "s16le", "pipe:1"],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    const chunks: Buffer[] = [];
    let size = 0;
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      resolve(null);
    }, timeoutMs);
    child.stdout.on("data", (chunk: Buffer) => {
      size += chunk.byteLength;
      if (size <= 8 * 1024 * 1024) chunks.push(chunk);
    });
    child.on("error", () => {
      clearTimeout(timer);
      resolve(null);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) return resolve(null);
      resolve(Buffer.concat(chunks));
    });
  });
}

function pitchHz(frame: Float64Array): { hz: number; strength: number } {
  const minLag = Math.floor(SAMPLE_RATE / 350);
  const maxLag = Math.floor(SAMPLE_RATE / 80);
  let bestLag = 0;
  let best = 0;
  let energy = 0;
  for (let i = 0; i < frame.length; i += 1) energy += frame[i]! * frame[i]!;
  if (energy < 1e-6) return { hz: 0, strength: 0 };
  for (let lag = minLag; lag <= maxLag; lag += 1) {
    let sum = 0;
    for (let i = 0; i < frame.length - lag; i += 1) sum += frame[i]! * frame[i + lag]!;
    if (sum > best) {
      best = sum;
      bestLag = lag;
    }
  }
  return { hz: bestLag ? SAMPLE_RATE / bestLag : 0, strength: best / energy };
}

/** Classify a decoded soundtrack. Exported so tests can feed PCM without a container. */
export function classifyPcm(pcm: Int16Array): AudioVerdict {
  if (pcm.length < FRAME * 8) return pcm.length === 0 ? "none" : "uncertain";
  const frames = Math.floor(pcm.length / FRAME);
  const rms: number[] = [];
  let voiced = 0;
  let energetic = 0;
  for (let f = 0; f < frames; f += 1) {
    const slice = new Float64Array(FRAME);
    let sum = 0;
    let zc = 0;
    let prev = 0;
    for (let i = 0; i < FRAME; i += 1) {
      const sample = pcm[f * FRAME + i]! / 32768;
      slice[i] = sample;
      sum += sample * sample;
      if (i > 0 && ((prev >= 0 && sample < 0) || (prev < 0 && sample >= 0))) zc += 1;
      prev = sample;
    }
    const level = Math.sqrt(sum / FRAME);
    rms.push(level);
    if (level < 0.02) continue;
    energetic += 1;
    const pitch = pitchHz(slice);
    const zcr = zc / FRAME;
    if (pitch.strength > 0.35 && pitch.hz >= 80 && pitch.hz <= 350 && zcr < 0.25) voiced += 1;
  }
  const peak = rms.reduce((max, value) => Math.max(max, value), 0);
  if (peak < 0.015) return "silent";
  if (energetic === 0) return "silent";
  const voicedShare = voiced / energetic;
  if (voiced >= 12 && voicedShare >= 0.08) return "voice";
  if (voicedShare <= 0.03 && voiced < 8) return "sea";
  return "uncertain";
}

export async function readAudioVerdict(source: Uint8Array | { path: string } | { url: string }): Promise<AudioVerdict> {
  const dir = await mkdtemp(path.join(tmpdir(), "gsr-audio-"));
  try {
    let input: string;
    if (source instanceof Uint8Array) {
      input = path.join(dir, "wave.bin");
      await writeFile(input, source);
    } else if ("path" in source) input = source.path;
    else input = source.url;
    const pcm = await runPcm(input, 25_000);
    if (!pcm) return "uncertain";
    if (pcm.byteLength < 2) return "none";
    const samples = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.byteLength / 2));
    return classifyPcm(samples);
  } catch {
    return "uncertain";
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function publishedEnvelopeShouldMute(
  entryId: string,
  source: Uint8Array | { path: string } | { url: string },
): Promise<boolean> {
  if (publishedAudioMustStay(entryId)) return false;
  return shouldMutePublishedAudio(await readAudioVerdict(source));
}
