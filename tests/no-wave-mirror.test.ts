import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Bruno 16/12: no wave may be mirrored or turned on a screen, an envelope, or a download.
 * The one allowed hflip is the grayscale duplicate-matching thumbnail inside lib/video-frames.ts.
 * Those pixels become perceptual hashes (lib/wave-match.ts) and are never a picture anyone sees.
 */
const ROOTS = ["app", "components", "lib"];

/** Picture flips. `rotate(` in a loading animation is not one of these. */
const FLIP = /scaleX\(\s*-1|scale\(\s*-1\s*,|rotateY\(\s*180|\bhflip\b|\bvflip\b|\btranspose\b|-scale-x-|scale-x-\[-1\]|rotate-y-180|scale3d\(\s*-1|matrix\(\s*-1\s*,/;

const ALLOWED_HFLIP = 'flip ? "hflip"';

type Hit = { file: string; line: number; text: string };

function filesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules") continue;
      out.push(...filesUnder(rel));
    } else if (/\.(ts|tsx|js|jsx|css|mjs)$/.test(entry.name)) out.push(rel);
  }
  return out;
}

function hitsIn(file: string): Hit[] {
  const source = readFileSync(file, "utf8");
  const lines = source.split("\n");
  const found: Hit[] = [];
  lines.forEach((text, index) => {
    if (!FLIP.test(text)) return;
    found.push({ file, line: index + 1, text: text.trim() });
  });
  const tags = source.match(/<(?:video|img)\b[^>]*>/g) ?? [];
  for (const tag of tags) {
    if (!FLIP.test(tag)) continue;
    const line = source.slice(0, source.indexOf(tag)).split("\n").length;
    const text = tag.replace(/\s+/g, " ").slice(0, 200);
    if (!found.some((hit) => hit.line === line && hit.text.includes(text.slice(0, 40)))) {
      found.push({ file, line, text });
    }
  }
  return found;
}

function isDuplicateThumb(hit: Hit): boolean {
  return hit.file === "lib/video-frames.ts" && hit.text.includes(ALLOWED_HFLIP);
}

describe("no user-facing wave is mirrored", () => {
  const files = ROOTS.flatMap(filesUnder);
  const hits = files.flatMap(hitsIn);

  it("app, components and lib have no picture flip except the duplicate-matching thumbnail", () => {
    const forbidden = hits.filter((hit) => !isDuplicateThumb(hit));
    expect(forbidden).toEqual([]);
    const allowed = hits.filter(isDuplicateThumb);
    expect(allowed).toHaveLength(1);
    expect(allowed[0]).toMatchObject({ file: "lib/video-frames.ts" });
    expect(allowed[0]!.text).toContain(ALLOWED_HFLIP);
  });

  it("that thumbnail is grayscale hashes, and nothing user-facing renders it", () => {
    const frames = readFileSync("lib/video-frames.ts", "utf8");
    const hflipLines = frames.split("\n").flatMap((text, index) => (/\bhflip\b/.test(text) ? [index + 1] : []));
    expect(hflipLines).toEqual([hits.find(isDuplicateThumb)!.line]);

    const jpegAt = frames.indexOf("const jpeg = await run(");
    const jpeg = frames.slice(jpegAt, frames.indexOf("if (layers.full.length"));
    expect(jpeg).toContain('"-vf"');
    expect(jpeg).toContain("scale=480:-2");
    expect(jpeg).toContain("image2pipe");
    expect(jpeg).not.toMatch(/\bhflip\b|\bvflip\b|\btranspose\b|scaleX\(\s*-1/);

    expect(frames).toContain("dHashFromGray");
    expect(frames).toContain("out.fullFlipped.push(at(LAYERS))");
    expect(frames).toContain("const hashes = [...pick(layers.full), ...pick(layers.center)]");
    expect(frames).not.toMatch(/jpegs:[\s\S]{0,80}hflip/);

    const flippedField = /fullFlipped|centerFlipped|zoomsFlipped/;
    const readers: string[] = [];
    for (const file of files) {
      if (flippedField.test(readFileSync(file, "utf8"))) readers.push(file);
    }
    expect(readers.sort()).toEqual(["lib/video-frames.ts", "lib/wave-match.ts"]);

    const match = readFileSync("lib/wave-match.ts", "utf8");
    expect(match).toContain("dense.fullFlipped");
    expect(match).not.toMatch(/<img|<video|createElement|image\/jpeg|new Response|drawImage/);

    for (const dir of ["app", "components"]) {
      for (const file of filesUnder(dir)) {
        const text = readFileSync(file, "utf8");
        expect(text, file).not.toMatch(flippedField);
        expect(text, file).not.toMatch(/\bhflip\b/);
      }
    }

    const entry = readFileSync("app/actions/entry.ts", "utf8");
    expect(entry).toContain("jpegs = sampled.jpegs");
    expect(entry).toContain("jpegs.slice(0, 6)");
    expect(entry).not.toMatch(/fullFlipped|centerFlipped|zoomsFlipped/);
    const stored = entry.slice(entry.indexOf("entryKeyframe.createMany"));
    expect(stored.startsWith("entryKeyframe.createMany")).toBe(true);
    expect(stored.slice(0, 400)).not.toMatch(/dense|hflip/);

    const route = readFileSync("app/admin/review/frame/[id]/route.ts", "utf8");
    expect(route).toContain('"Content-Type": "image/jpeg"');
    expect(route).not.toMatch(/\bhflip\b|scaleX\(\s*-1|rotateY\(\s*180/);

    const poster = readFileSync("components/SurfPoster.tsx", "utf8");
    expect(poster).toContain("ctx.drawImage(frame, 0, 0, canvas.width, canvas.height)");
    const clip = readFileSync("components/WaveClip.tsx", "utf8");
    expect(clip).toContain("<video");
    expect(clip).not.toMatch(/scaleX\(\s*-1|-scale-x-|rotateY\(\s*180|\bhflip\b/);
  });
});
