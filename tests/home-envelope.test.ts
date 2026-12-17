import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { envelopeDuration } from "@/lib/envelope-render";
import { HOME_SHOWCASE_FILE, HOME_SHOWCASE_ID, fileByteSpan } from "@/lib/showcase-file";
import { ffmpegPath, parseDuration } from "@/lib/video-frames";

/** C0015 Pool Ride, the whole wave (ffprobe, 18.5185 s). The homepage envelope is this file, uncut. */
const MASTER_SECONDS = 18.5185;

describe("homepage envelope file", () => {
  it("is the whole master plus the Art. 32 cards, and it is not turned", () => {
    const log = spawnSync(ffmpegPath(), ["-hide_banner", "-i", HOME_SHOWCASE_FILE]).stderr.toString();
    const duration = parseDuration(log);
    expect(duration).not.toBeNull();
    expect(Math.abs(duration! - envelopeDuration(MASTER_SECONDS))).toBeLessThan(0.2);
    expect(log).toContain("1280x720");
    expect(log).not.toMatch(/\b(hflip|vflip|transpose|rotate)\b/i);
    expect(log).not.toMatch(/displaymatrix|rotation of/i);
  });
});

describe("homepage showcase route", () => {
  it("serves the local envelope for the homepage id and does not flip the picture", () => {
    const route = readFileSync("app/media/showcase/pool/route.ts", "utf8");
    const helper = readFileSync("lib/showcase-file.ts", "utf8");
    expect(route).toContain("HOME_SHOWCASE_ID");
    expect(route).toContain("streamShowcaseFile");
    expect(HOME_SHOWCASE_ID).toBe("gd93proofwave1");
    expect(route).not.toMatch(/\bhflip\b|\bvflip\b|\btranspose\b/);
    expect(helper).not.toMatch(/\bhflip\b|\bvflip\b|\btranspose\b/);
  });

  it("answers a single byte range and refuses a range past the end", () => {
    expect(fileByteSpan("bytes=0-99", 1000)).toEqual({ start: 0, end: 99 });
    expect(fileByteSpan("bytes=100-", 1000)).toEqual({ start: 100, end: 999 });
    expect(fileByteSpan("bytes=-20", 1000)).toEqual({ start: 980, end: 999 });
    expect(fileByteSpan("bytes=1000-", 1000)).toBeNull();
    expect(fileByteSpan("bytes=5-1", 1000)).toBeNull();
  });
});
