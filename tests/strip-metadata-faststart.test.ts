import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { stripContainerMetadata } from "@/lib/strip-metadata";
import { ffmpegPath } from "@/lib/video-frames";

/** Top-level MP4 boxes in file order: [type, offset]. */
function topLevelBoxes(bytes: Uint8Array): Array<[string, number]> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const boxes: Array<[string, number]> = [];
  let offset = 0;
  while (offset + 8 <= bytes.byteLength) {
    let size = view.getUint32(offset);
    const type = String.fromCharCode(bytes[offset + 4]!, bytes[offset + 5]!, bytes[offset + 6]!, bytes[offset + 7]!);
    if (size === 1) size = Number(view.getBigUint64(offset + 8));
    boxes.push([type, offset]);
    if (size < 8) break;
    offset += size;
  }
  return boxes;
}

describe("stripContainerMetadata faststart", () => {
  it("puts moov before mdat and still drops container location tags", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "gsr-faststart-test-"));
    try {
      const source = path.join(dir, "source.mp4");
      // Phone-style file: mdat first, moov last, with a location tag in the container.
      execFileSync(
        ffmpegPath(),
        [
          "-hide_banner", "-loglevel", "error", "-y",
          "-f", "lavfi", "-i", "testsrc=size=320x240:rate=30:duration=2",
          "-c:v", "libx264", "-pix_fmt", "yuv420p",
          "-metadata", "location=+23.5505-046.6333/",
          source,
        ],
        { stdio: "ignore" },
      );
      const input = new Uint8Array(readFileSync(source));
      const before = topLevelBoxes(input).map(([type]) => type);
      expect(before.indexOf("moov")).toBeGreaterThan(before.indexOf("mdat"));
      // ffmpeg writes the ISO 6709 location as a QuickTime "loci" box (binary fixed-point), not ASCII.
      expect(Buffer.from(input).includes(Buffer.from("loci"))).toBe(true);

      return stripContainerMetadata(input).then((stripped) => {
        expect(stripped).not.toBeNull();
        const order = topLevelBoxes(stripped!).map(([type]) => type);
        expect(order.indexOf("moov")).toBeGreaterThanOrEqual(0);
        expect(order.indexOf("moov")).toBeLessThan(order.indexOf("mdat"));
        expect(Buffer.from(stripped!).includes(Buffer.from("loci"))).toBe(false);
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});
