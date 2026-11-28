import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { ffmpegPath } from "@/lib/video-frames";

/**
 * Remux a copy with no container metadata. The picture and audio streams are copied, not re-encoded.
 * Location, device, and other tags do not survive. Returns null when ffmpeg cannot remux the file.
 */
export async function stripContainerMetadata(bytes: Uint8Array): Promise<Uint8Array | null> {
  const dir = await mkdtemp(path.join(tmpdir(), "gsr-strip-"));
  const input = path.join(dir, "in.bin");
  const output = path.join(dir, "out.mp4");
  try {
    await writeFile(input, bytes);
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

function run(binary: string, args: string[]): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(binary, args, { stdio: "ignore" });
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      resolve(1);
    }, 30_000);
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
