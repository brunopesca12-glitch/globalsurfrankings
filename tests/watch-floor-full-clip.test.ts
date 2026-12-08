import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ffmpegPath } from "@/lib/video-frames";
import { mp4DurationSeconds } from "@/lib/clip-duration";
import {
  comparisonWatchAllows,
  rememberWatch,
  setWatchAllows,
  watchFloorRemainingMs,
  type WatchJar,
} from "@/lib/judge-watch";
import { confirmGate, secondsLeft, watchSecondsLeft } from "@/lib/place-confirm";
import { floorMsForDurations, WATCH_FLOOR_MAX_MS, WATCH_FLOOR_MS } from "@/lib/watch-floor";

function jar(): WatchJar & { all(): { name: string; value: string }[] } {
  const store = new Map<string, string>();
  return {
    get: (name) => (store.has(name) ? { value: store.get(name)! } : undefined),
    getAll: () => [...store].map(([name, value]) => ({ name, value })),
    set: (name, value, options) => {
      if (options.maxAge === 0) store.delete(name);
      else store.set(name, value);
    },
    all: () => [...store].map(([name, value]) => ({ name, value })),
  };
}

/** A minimal MP4 header: ftyp, then moov > mvhd with the given timescale and duration. */
function mp4(timescale: number, duration: number, version: 0 | 1 = 0): Uint8Array {
  const body = new Uint8Array(version === 0 ? 100 : 112);
  const view = new DataView(body.buffer);
  const at = 8; // after the box size and "mvhd"
  body.set([0x6d, 0x76, 0x68, 0x64], 4);
  view.setUint32(0, body.length);
  body[at] = version;
  if (version === 0) {
    view.setUint32(at + 12, timescale);
    view.setUint32(at + 16, duration);
  } else {
    view.setUint32(at + 20, timescale);
    view.setBigUint64(at + 24, BigInt(duration));
  }
  const head = new Uint8Array(24);
  head.set([0x66, 0x74, 0x79, 0x70], 4);
  new DataView(head.buffer).setUint32(0, 24);
  const out = new Uint8Array(head.length + body.length);
  out.set(head, 0);
  out.set(body, head.length);
  return out;
}

describe("watch floor is the longest clip's full length", () => {
  it("takes the longest known length, in whole seconds, rounded up", () => {
    expect(floorMsForDurations([8.2, 17.03, 12])).toBe(18_000);
    expect(floorMsForDurations([17.52])).toBe(18_000);
    expect(floorMsForDurations([25])).toBe(25_000);
  });

  it("falls back to the current 10 s floor when a length is not known", () => {
    expect(floorMsForDurations([])).toBe(WATCH_FLOOR_MS);
    expect(floorMsForDurations([null, undefined])).toBe(WATCH_FLOOR_MS);
    expect(floorMsForDurations([Number.NaN, Infinity, 0, -3])).toBe(WATCH_FLOOR_MS);
    // One length unknown counts as 10 s, so a short clip beside it cannot lower the floor.
    expect(floorMsForDurations([4, null])).toBe(WATCH_FLOOR_MS);
    expect(floorMsForDurations([17.03, null])).toBe(18_000);
  });

  it("never exceeds the cap, whatever a file claims", () => {
    expect(floorMsForDurations([600])).toBe(WATCH_FLOOR_MAX_MS);
  });

  it("the server refuses a confirm after 10 s on a 17 s clip, and opens at the full length", () => {
    const cookies = jar();
    const secret = "test-secret";
    const servedAt = 1_000_000;
    rememberWatch(cookies, { userId: "judge", ballotId: "b1", entryId: "new", secret, now: servedAt });
    rememberWatch(cookies, { userId: "judge", ballotId: "b1", entryId: "neighbour", secret, now: servedAt });
    const pairs = [
      { ballotId: "b1", entryId: "new" },
      { ballotId: "b1", entryId: "neighbour" },
    ];
    const floor = floorMsForDurations([17.03, 9.1]);
    expect(floor).toBe(18_000);
    // The old rule would have opened here.
    expect(setWatchAllows(pairs, cookies.all(), "judge", secret, servedAt + WATCH_FLOOR_MS)).toBe(true);
    expect(setWatchAllows(pairs, cookies.all(), "judge", secret, servedAt + WATCH_FLOOR_MS, floor)).toBe(false);
    expect(watchFloorRemainingMs(pairs, cookies.all(), "judge", secret, servedAt + 10_000, floor)).toBe(8_000);
    expect(setWatchAllows(pairs, cookies.all(), "judge", secret, servedAt + floor, floor)).toBe(true);
    expect(comparisonWatchAllows("new", "neighbour", "b1", "judge", cookies.all(), secret, servedAt + 12_000, floor)).toBe(false);
    expect(comparisonWatchAllows("new", "neighbour", "b1", "judge", cookies.all(), secret, servedAt + 18_000, floor)).toBe(true);
  });

  it("an unserved clip leaves the whole floor, not 10 s", () => {
    expect(watchFloorRemainingMs([{ ballotId: "b", entryId: "x" }], [], "judge", "test-secret", 5, 18_000)).toBe(18_000);
  });

  it("the browser counts played time to the same floor, and the button says how long", () => {
    const floor = 18_000;
    expect(watchSecondsLeft({ playedMs: 10_000, wallFloorFrom: null, now: 0 }, floor)).toBe(8);
    expect(watchSecondsLeft({ playedMs: 18_000, wallFloorFrom: null, now: 0 }, floor)).toBe(0);
    expect(watchSecondsLeft({ playedMs: 30_000, wallFloorFrom: null, now: 0 }, floor)).toBe(0);
    expect(secondsLeft(1_000, 1_000 + 12_000, floor)).toBe(6);
    const gate = confirmGate(
      {
        pending: false,
        navigating: false,
        watchedNew: true,
        needAbove: false,
        needBelow: false,
        watchedAbove: false,
        watchedBelow: false,
        secondsLeft: 8,
        floorSeconds: 18,
        confirmLabel: "Confirm this place",
      },
      "en",
    );
    expect(gate.reason).toBe("You must watch the whole clip (18 s, the longest wave on screen) before confirming.");
    const pt = confirmGate(
      { pending: false, navigating: false, watchedNew: true, needAbove: false, needBelow: false, watchedAbove: false, watchedBelow: false, secondsLeft: 8, floorSeconds: 18, confirmLabel: "Confirmar" },
      "pt",
    );
    expect(pt.reason).toBe("Você precisa assistir ao clipe inteiro (18 s, a onda mais longa na tela) antes de confirmar.");
  });
});

describe("clip length from the MP4 header", () => {
  it("reads version 0 and version 1 headers", () => {
    expect(mp4DurationSeconds(mp4(1000, 17_030))).toBeCloseTo(17.03, 2);
    expect(mp4DurationSeconds(mp4(90_000, 1_576_800, 1))).toBeCloseTo(17.52, 2);
  });

  it("returns null for bytes without a believable length", () => {
    expect(mp4DurationSeconds(new Uint8Array(4096))).toBeNull();
    expect(mp4DurationSeconds(mp4(1000, 0))).toBeNull();
    expect(mp4DurationSeconds(mp4(0, 5000))).toBeNull();
    expect(mp4DurationSeconds(mp4(1000, 10_000_000))).toBeNull();
  });
});

describe("clip length from a real encoded file", () => {
  it("reads the length of a faststart MP4 and of one with the header at the end", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "gsr-floor-"));
    try {
      const faststart = path.join(dir, "fast.mp4");
      const tail = path.join(dir, "tail.mp4");
      const base = ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=320x240:rate=25", "-t", "3.4", "-pix_fmt", "yuv420p"];
      execFileSync(ffmpegPath(), [...base, "-movflags", "+faststart", faststart]);
      execFileSync(ffmpegPath(), [...base, tail]);
      expect(mp4DurationSeconds(new Uint8Array(readFileSync(faststart)))).toBeCloseTo(3.4, 1);
      expect(mp4DurationSeconds(new Uint8Array(readFileSync(tail)))).toBeCloseTo(3.4, 1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("the players report their length without touching a spent event", () => {
  it("never reads currentTarget inside a state updater", () => {
    for (const file of ["components/PlaceBoard.tsx", "components/DuelStage.tsx", "components/RewatchSequence.tsx"]) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toMatch(/set[A-Za-z]+\(\(prev\)[^;]*currentTarget/);
    }
  });
});
