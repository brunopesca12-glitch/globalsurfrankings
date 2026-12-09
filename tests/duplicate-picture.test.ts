import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ALREADY_ENTERED_MESSAGE, findDuplicate, type KnownWave } from "@/lib/duplicates";
import { decideSubmission } from "@/lib/submission-check";
import { ffmpegPath, sampleFrames } from "@/lib/video-frames";
import { sha256Hex } from "@/lib/video-bytes";
import { distinctVideos, sameVideoIds, sharesVideo, withoutSameVideo } from "@/lib/video-identity";
import { sameVideoOpenBallotIds } from "@/lib/judge-queue";
import { TEST_DESK_RULES } from "./fixtures/desk-rules.test-values";

/**
 * The picture match at upload (lib/wave-match.ts) on a real surf clip and the ways someone
 * would re-enter it: the same file, a mirror, a crop, a trim, a re-encode, and combinations.
 * A different wave must pass.
 */
const MASTER = path.resolve("tests/e2e-staging/fixtures/bruno-b17-wave.mp4");
const OTHERS = ["foam", "gold", "ocean", "sand"].map((name) => path.resolve(`public/demo-waves/${name}.mp4`));

let dir = "";
const bytes: Record<string, Uint8Array> = {};
let master: Awaited<ReturnType<typeof sampleFrames>>;
let known: KnownWave[] = [];

function encode(name: string, args: string[], input = MASTER): Uint8Array {
  const out = path.join(dir, `${name}.mp4`);
  execFileSync(ffmpegPath(), ["-hide_banner", "-loglevel", "error", "-y", ...args.slice(0, args.indexOf("-i")), "-i", input, ...args.slice(args.indexOf("-i") + 2), "-an", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-preset", "veryfast", out]);
  return new Uint8Array(readFileSync(out));
}

const VARIANTS: Record<string, string[]> = {
  hflip: ["-i", "x", "-vf", "hflip"],
  trim: ["-ss", "2", "-i", "x", "-t", "5"],
  reencode: ["-i", "x", "-vf", "scale=480:-2", "-crf", "36"],
  "crop 85% centred": ["-i", "x", "-vf", "crop=iw*0.85:ih*0.85"],
  "crop 70% centred": ["-i", "x", "-vf", "crop=iw*0.7:ih*0.7"],
  "mirror + trim": ["-ss", "1.5", "-i", "x", "-t", "6", "-vf", "hflip"],
  "mirror + crop + re-encode": ["-i", "x", "-vf", "hflip,crop=iw*0.85:ih*0.85,scale=640:-2", "-crf", "34"],
  "crop 85% to the corner": ["-i", "x", "-vf", "crop=iw*0.85:ih*0.85:iw*0.15:ih*0.15"],
};

async function decide(file: Uint8Array) {
  const sampled = await sampleFrames(file);
  return decideSubmission({
    attested: true,
    themeSlug: "pool-ride",
    videoUrl: null,
    contentSha256: sha256Hex(file),
    publicSha256: null,
    frameHashes: sampled.hashes,
    dense: sampled.dense,
    readable: true,
    known,
    observation: null,
    visionConfigured: false,
    locale: "en",
  });
}

beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "gsr-dup-"));
  bytes.master = new Uint8Array(readFileSync(MASTER));
  master = await sampleFrames(bytes.master);
  known = [{ contentSha256: sha256Hex(bytes.master), frameHashes: master.hashes, videoUrl: "https://example.invalid/stored.mp4" }];
  for (const [name, args] of Object.entries(VARIANTS)) bytes[name] = encode(name.replace(/\W+/g, "-"), args);
}, 120_000);

afterAll(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe("a wave that is already entered is refused at upload", () => {
  it("refuses the same file", async () => {
    const decision = await decide(bytes.master!);
    expect(decision).toEqual({ ok: false, error: ALREADY_ENTERED_MESSAGE.en });
  }, 60_000);

  it.each(Object.keys(VARIANTS))("refuses it when it comes back as: %s", async (name) => {
    const decision = await decide(bytes[name]!);
    expect(decision.ok, name).toBe(false);
    if (!decision.ok) expect(decision.error).toBe("This wave has already been entered.");
  }, 60_000);

  it("says it in Portuguese too", async () => {
    const sampled = await sampleFrames(bytes.hflip!);
    const decision = decideSubmission({
      attested: true,
      themeSlug: "pool-ride",
      videoUrl: null,
      contentSha256: sha256Hex(bytes.hflip!),
      frameHashes: sampled.hashes,
      dense: sampled.dense,
      readable: true,
      known,
      observation: null,
      visionConfigured: false,
      locale: "pt",
    });
    expect(decision).toEqual({ ok: false, error: "Esta onda já foi inscrita." });
  }, 60_000);

  it("lets a different wave through", async () => {
    for (const other of OTHERS) {
      const file = new Uint8Array(readFileSync(other));
      const sampled = await sampleFrames(file);
      const hit = findDuplicate({ contentSha256: sha256Hex(file), frameHashes: sampled.hashes, dense: sampled.dense, videoUrl: null, known });
      expect(hit, path.basename(other)).toBeNull();
    }
  }, 60_000);

  it("does not mistake a different part of a different wave for a repeat, mirrored or not", async () => {
    const file = encode("other-flip", ["-ss", "1", "-i", "x", "-t", "3", "-vf", "hflip"], OTHERS[0]!);
    const sampled = await sampleFrames(file);
    const hit = findDuplicate({ contentSha256: sha256Hex(file), frameHashes: sampled.hashes, dense: sampled.dense, videoUrl: null, known });
    expect(hit).toBeNull();
  }, 60_000);

  it("sends a picture that only might match to the desk instead of refusing it", () => {
    const stored = master.hashes;
    // Frames of the stored wave nudged one bit past the sure distance of the (test) desk rules: close, but not sure.
    const bits = TEST_DESK_RULES.duplicates.matchStrongDistance + 1;
    expect(bits).toBeLessThanOrEqual(TEST_DESK_RULES.duplicates.matchWeakDistance);
    const mask = (BigInt(1) << BigInt(bits)) - BigInt(1);
    const nudge = (hash: string) => (BigInt("0x" + hash) ^ mask).toString(16).padStart(16, "0");
    const near = stored.map(nudge);
    const dense = { full: near, center: near, fullFlipped: [], centerFlipped: [] };
    const hit = findDuplicate({ contentSha256: null, frameHashes: null, dense, videoUrl: null, known });
    expect(hit).toEqual({ kind: "unsure" });
    const decision = decideSubmission({
      attested: true,
      themeSlug: "pool-ride",
      videoUrl: null,
      contentSha256: null,
      frameHashes: null,
      dense,
      readable: true,
      known,
      observation: null,
      visionConfigured: false,
      locale: "en",
    });
    expect(decision.ok).toBe(true);
    if (decision.ok) {
      expect(decision.reviewStatus).toBe("PENDING_REVIEW");
      expect(decision.modalityNote).toMatch(/already entered/);
    }
  });
});

describe("a ballot is never built from the same video", () => {
  const a = { id: "a", blobPath: "waves/x.mp4", contentSha256: "s1" };
  const aCopy = { id: "a2", blobPath: "waves/x.mp4", contentSha256: "s2" };
  const aHash = { id: "a3", blobPath: "waves/y.mp4", contentSha256: "s1" };
  const b = { id: "b", blobPath: "waves/z.mp4", contentSha256: "s9" };

  it("knows an entry, a shared file and a shared hash are the same video", () => {
    expect(sharesVideo(a, a)).toBe(true);
    expect(sharesVideo(a, aCopy)).toBe(true);
    expect(sharesVideo(a, aHash)).toBe(true);
    expect(sharesVideo(a, b)).toBe(false);
    expect(sharesVideo({ id: "n1" }, { id: "n2" })).toBe(false);
  });

  it("drops the subject and its copies from a board, keeps other waves", () => {
    expect(withoutSameVideo(a, [a, aCopy, aHash, b]).map((e) => e.id)).toEqual(["b"]);
    expect(sameVideoIds(a, [a, aCopy, b])).toEqual(["a", "a2"]);
  });

  it("draws one wave per video and never one that matches a wave already on the judge's list", () => {
    expect(distinctVideos([a, aCopy, b]).map((e) => e.id)).toEqual(["a", "b"]);
    expect(distinctVideos([aCopy, aHash, b], [a]).map((e) => e.id)).toEqual(["b"]);
  });

  it("drops an open ballot whose wave plays the video of a sealed wave, or of an earlier open ballot", () => {
    const identities = new Map([a, aCopy, aHash, b].map((e) => [e.id, e]));
    const ballots = [
      { id: "k1", status: "SEALED", entryId: "a" },
      { id: "k2", status: "OPEN", entryId: "a2" },
      { id: "k3", status: "OPEN", entryId: "b" },
      { id: "k4", status: "OPEN", entryId: "b" },
    ];
    expect(sameVideoOpenBallotIds(ballots, identities)).toEqual(["k2"]);
  });

  it("the judge queue uses the guard at the draw, the comparison and the placement", () => {
    const source = readFileSync("lib/judge-queue.ts", "utf8");
    expect(source).toContain("sameVideoOpenBallotIds(existing, heldIdentities)");
    expect(source).toContain("distinctVideos(");
    expect(source).toMatch(/sameVideoIds\(identityOf\(pairIdentities, ballot\.entryId\)/);
    expect(source).toMatch(/if \(clash\) return \{ outcome: "rejected" \}/);
  });
});
