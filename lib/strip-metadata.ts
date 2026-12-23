import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { ffmpegPath } from "@/lib/video-frames";
import { storePrivateVideoStream } from "@/lib/blob-object";

/**
 * What is stripped from an upload, for every account.
 *
 * When the remux below succeeds, the stored public file and the retained private file are that remux.
 * Container GPS (ISO 6709 and location tags), device make and model, and other container tags do not survive.
 * The picture and audio streams are copied, not re-encoded, so coordinates drawn on the image are not removed.
 *
 * A direct upload lands in a private Blob. The address cannot be fetched without the store token,
 * and it is never a public URL. The server reads the bytes, remuxes them, stores that remux
 * in the private Blob, and deletes the intake object. Postgres keeps the pathname, not the bytes.
 * Blob does not strip metadata before the bytes land.
 * An abandoned private file is deleted within 24 hours. That is not a public window.
 *
 * When ffmpeg cannot remux the file, the original is kept only in private storage, it is not given a
 * public URL, and the entry does not store latitude, longitude, or a device name. The wave stays in
 * review until a clean public file exists.
 */
export const LOCATION_STRIPPING = {
  strippedWhenRemuxSucceeds: ["container GPS", "device make and model", "other container tags"],
  notStripped: ["coordinates burned into the picture", "a file that cannot be remuxed, kept private only"],
  persistedOnEntry: { captureLat: null, captureLng: null, captureDevice: null },
  originalAccess: "private",
  publicWindowMs: 0,
} as const;

/**
 * Remux a copy with no container metadata. The picture and audio streams are copied, not re-encoded.
 * Location, device, and other tags do not survive. Returns null when ffmpeg cannot remux the file.
 */
export async function stripContainerMetadata(bytes: Uint8Array): Promise<Uint8Array | null> {
  return stripContainerMetadataFrom(bytes);
}

export async function stripContainerMetadataFrom(source: Uint8Array | string): Promise<Uint8Array | null> {
  const dir = await mkdtemp(path.join(tmpdir(), "gsr-strip-"));
  const input = typeof source === "string" ? source : path.join(dir, "in.bin");
  const output = path.join(dir, "out.mp4");
  try {
    if (typeof source !== "string") await writeFile(input, source);
    const code = await run(ffmpegPath(), [
      "-hide_banner",
      "-y",
      "-i",
      input,
      "-map",
      "0:v:0",
      "-map",
      "0:a?",
      "-c",
      "copy",
      "-map_metadata",
      "-1",
      "-map_metadata:s:v",
      "-1",
      "-map_metadata:s:a",
      "-1",
      "-map_chapters",
      "-1",
      "-fflags",
      "+bitexact",
      // Move the moov atom in front of mdat so players can start before the whole file arrives.
      "-movflags",
      "+faststart",
      output,
    ]);
    if (code !== 0) return null;
    const stripped = await readFile(output);
    if (stripped.byteLength < 32) return null;
    return new Uint8Array(stripped.buffer, stripped.byteOffset, stripped.byteLength);
  } catch {
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/**
 * Remux a large original from a URL straight into Blob. The original is not written to /tmp
 * and the remux is not held in memory. Fragmented MP4 lets ffmpeg write the stream without a seekable output file.
 */
export async function stripContainerMetadataFromUrl(url: string): Promise<{ pathname: string; sha256: string } | null> {
  const child = spawn(
    ffmpegPath(),
    [
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      url,
      "-map",
      "0:v:0",
      "-map",
      "0:a?",
      "-c",
      "copy",
      "-map_metadata",
      "-1",
      "-map_metadata:s:v",
      "-1",
      "-map_metadata:s:a",
      "-1",
      "-map_chapters",
      "-1",
      "-fflags",
      "+bitexact",
      "-movflags",
      "frag_keyframe+empty_moov",
      "-f",
      "mp4",
      "pipe:1",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  const hash = createHash("sha256");
  let size = 0;
  const hashed = new PassThrough();
  child.stdout.on("data", (chunk: Buffer) => {
    hash.update(chunk);
    size += chunk.byteLength;
  });
  child.stdout.pipe(hashed);
  const timer = setTimeout(() => child.kill("SIGKILL"), 180_000);
  try {
    const stored = await storePrivateVideoStream(hashed, "video/mp4");
    const code = await new Promise<number>((resolve) => {
      child.on("close", (value) => resolve(value ?? 1));
      child.on("error", () => resolve(1));
    });
    if (code !== 0 || !stored || size < 32) return null;
    return { pathname: stored.pathname, sha256: hash.digest("hex") };
  } catch {
    child.kill("SIGKILL");
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function run(binary: string, args: string[]): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(binary, args, { stdio: "ignore" });
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      resolve(1);
    }, 90_000);
    child.on("error", () => {
      clearTimeout(timer);
      resolve(1);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve(code ?? 1);
    });
  });
}
