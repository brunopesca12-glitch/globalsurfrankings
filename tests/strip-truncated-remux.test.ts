import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { probeMedia, remuxIsComplete, remuxOutputMatchesSource } from "@/lib/strip-metadata";
import { ffmpegPath } from "@/lib/video-frames";

describe("truncated remux is rejected", () => {
  it("rejects a half-written ffmpeg output even when the header still reports the source duration", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "gsr-trunc-"));
    try {
      const source = path.join(dir, "source.mp4");
      const remux = path.join(dir, "remux.mp4");
      const truncated = path.join(dir, "truncated.mp4");
      execFileSync(
        ffmpegPath(),
        [
          "-hide_banner",
          "-loglevel",
          "error",
          "-y",
          "-f",
          "lavfi",
          "-i",
          "testsrc=size=320x240:rate=30:duration=2",
          "-f",
          "lavfi",
          "-i",
          "sine=frequency=440:duration=2",
          "-c:v",
          "libx264",
          "-pix_fmt",
          "yuv420p",
          "-c:a",
          "aac",
          "-shortest",
          source,
        ],
        { stdio: "ignore" },
      );
      execFileSync(
        ffmpegPath(),
        [
          "-hide_banner",
          "-loglevel",
          "error",
          "-y",
          "-i",
          source,
          "-map",
          "0:v:0",
          "-map",
          "0:a?",
          "-c",
          "copy",
          "-movflags",
          "frag_keyframe+empty_moov",
          "-f",
          "mp4",
          remux,
        ],
        { stdio: "ignore" },
      );
      const cleanCut = path.join(dir, "clean-cut.mp4");
      execFileSync(
        ffmpegPath(),
        ["-hide_banner", "-loglevel", "error", "-y", "-i", source, "-t", "1.1", "-c", "copy", cleanCut],
        { stdio: "ignore" },
      );
      const bytes = readFileSync(remux);
      expect(bytes.byteLength).toBeGreaterThan(32);
      writeFileSync(truncated, bytes.subarray(0, Math.floor(bytes.byteLength / 2)));

      const sourceProbe = await probeMedia(source);
      const truncatedProbe = await probeMedia(truncated);
      expect(sourceProbe?.video).toBe(true);
      expect(truncatedProbe?.duration).toBeGreaterThan(1.5);
      expect(remuxIsComplete(sourceProbe!, truncatedProbe!, 0.23)).toBe(false);
      expect(await remuxOutputMatchesSource(source, remux)).toBe(true);
      expect(await remuxOutputMatchesSource(source, truncated)).toBe(false);
      expect(await remuxOutputMatchesSource(source, cleanCut)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 30_000);

  it("keeps the original when the streamed remux cannot be verified", () => {
    const strip = readFileSync("lib/strip-metadata.ts", "utf8");
    expect(strip).toContain("remuxMatchesSource");
    expect(strip).toContain("deletePrivateBlob(stored.pathname)");
    expect(strip).toContain("-xerror");
    expect(strip).toContain("progress=end");
    expect(strip).toContain("matches.at(-1)");
    const entry = readFileSync("app/actions/entry.ts", "utf8");
    expect(entry).toContain("streamedStrip");
    expect(entry).toContain(": intake.filePath");
    expect(entry).toContain("A failed or inconclusive strip must not delete the surfer's upload");
    expect(entry).not.toMatch(/if \(!stored\) \{\s*await discardBlob\(intake\.blobUrl\);/);
  });
});
