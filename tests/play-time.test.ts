import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  advancePlayClock,
  breakPlayClock,
  NEIGHBOR_WATCH_MS,
  PLAY_CLOCK_START,
  STALL_GIVE_UP_MS,
  STALL_RELOAD_MS,
  STALL_RETRY_MS,
  stallStep,
  type StallWatch,
  type PlayClock,
  type PlaySample,
} from "@/lib/play-time";

const play = (at: number, currentTime: number, over: Partial<PlaySample> = {}): PlaySample => ({
  at,
  currentTime,
  paused: false,
  visible: true,
  ...over,
});

function run(samples: PlaySample[]): PlayClock {
  return samples.reduce(advancePlayClock, PLAY_CLOCK_START);
}

describe("real playback clock", () => {
  it("credits time only while currentTime advances in step with the wall clock", () => {
    const clock = run([play(0, 0), play(250, 0.25), play(500, 0.5), play(750, 0.75), play(1_000, 1)]);
    expect(Math.round(clock.playedMs)).toBe(1_000);
  });

  it("earns nothing while WebKit reports playing but the frame stays at the start", () => {
    // readyState 2, t≈0.27 for 2 s: timeupdate keeps firing with the same currentTime.
    const clock = run([play(0, 0.27), play(250, 0.27), play(500, 0.27), play(1_000, 0.27), play(2_000, 0.27)]);
    expect(clock.playedMs).toBe(0);
  });

  it("earns nothing while paused, off screen, or in a hidden tab", () => {
    expect(run([play(0, 0, { paused: true }), play(250, 0.25, { paused: true })]).playedMs).toBe(0);
    expect(run([play(0, 0, { visible: false }), play(250, 0.25, { visible: false })]).playedMs).toBe(0);
    const partly = run([play(0, 0), play(250, 0.25), play(500, 0.5, { visible: false }), play(750, 0.75, { visible: false }), play(1_000, 1)]);
    expect(Math.round(partly.playedMs)).toBe(250);
  });

  it("does not let a seek, a loop wrap, or a long stall skip the floor", () => {
    const seek = run([play(0, 0), play(250, 0.25), play(500, 20), play(750, 20.25)]);
    expect(Math.round(seek.playedMs)).toBe(500);
    const back = run([play(0, 5), play(250, 5.25), play(500, 0.1), play(750, 0.35)]);
    expect(Math.round(back.playedMs)).toBe(500);
    const stall = run([play(0, 0), play(10_000, 9.9)]);
    expect(stall.playedMs).toBe(0);
  });

  it("credits at most the wall time, so a fast clock cannot run ahead", () => {
    const clock = run([play(0, 0), play(1_000, 1.3)]);
    expect(clock.playedMs).toBe(1_000);
  });

  it("a break ends the stretch but keeps what was earned", () => {
    let clock = run([play(0, 0), play(250, 0.25), play(500, 0.5)]);
    clock = breakPlayClock(clock);
    expect(clock.last).toBeNull();
    clock = [play(5_000, 0.5), play(5_250, 0.75)].reduce(advancePlayClock, clock);
    expect(Math.round(clock.playedMs)).toBe(750);
  });

  it("reaches the 10 s floor only after 10 s of real playback", () => {
    const samples = Array.from({ length: 41 }, (_, i) => play(i * 250, (i * 250) / 1000));
    expect(Math.round(run(samples.slice(0, 20)).playedMs)).toBe(4_750);
    expect(Math.round(run(samples).playedMs)).toBe(10_000);
  });

  it("a neighbor needs a moment of real playback, not just a play event", () => {
    expect(NEIGHBOR_WATCH_MS).toBeGreaterThan(0);
    expect(NEIGHBOR_WATCH_MS).toBeLessThan(5_000);
  });
});

describe("wiring", () => {
  it("WaveClip reports visibility and keeps its default threshold and playback attributes", () => {
    const clip = readFileSync("components/WaveClip.tsx", "utf8");
    expect(clip).toContain("onVisibleChange");
    expect(clip).toContain("visibleThreshold = 0");
    expect(clip).toContain("playsInline");
    expect(clip).toContain("node.muted = true");
  });

  it("neighbors sit side by side and count as watched only after real playback", () => {
    const seq = readFileSync("components/RewatchSequence.tsx", "utf8");
    expect(seq).toContain("grid-cols-2");
    expect(seq).toContain("NEIGHBOR_WATCH_MS");
    expect(seq).toContain("onTimeUpdate={clock.onTimeUpdate}");
    expect(seq).not.toContain("onPlay=");
  });
});

describe("stall watchdog (GD-45 A2)", () => {
  function run(samples: [number, number][], loading = false) {
    let watch: StallWatch | null = null;
    const actions: string[] = [];
    for (const [at, currentTime] of samples) {
      const step = stallStep(watch, { at, currentTime, loading });
      watch = step.watch;
      actions.push(step.action);
    }
    return actions;
  }

  it("does nothing while currentTime moves", () => {
    expect(run([[0, 0], [500, 0.5], [1000, 1], [1500, 1.5], [2000, 2], [2500, 2.5]]).every((a) => a === "none")).toBe(true);
  });

  it("nudges once after 1.5 s frozen, then reloads the file and asks for the button after 3 s", () => {
    const actions = run([[0, 5.2], [500, 5.2], [1000, 5.2], [STALL_RETRY_MS, 5.2], [2000, 5.2], [2500, 5.2], [STALL_GIVE_UP_MS, 5.2], [3500, 5.2]]);
    expect(actions).toEqual(["none", "none", "none", "retry", "none", "none", "reload", "button"]);
  });

  it("keeps a request that is still loading: button at 3 s, reload only at 12 s (GD-45 P2)", () => {
    const frozen: [number, number][] = [[0, 5.2], [STALL_RETRY_MS, 5.2], [STALL_GIVE_UP_MS, 5.2], [6000, 5.2], [11_500, 5.2], [STALL_RELOAD_MS, 5.2], [13_000, 5.2]];
    expect(run(frozen, true)).toEqual(["none", "retry", "button", "button", "button", "reload", "button"]);
    // Nothing loading: the reload comes at 3 s.
    expect(run(frozen, false)).toEqual(["none", "retry", "reload", "button", "button", "button", "button"]);
  });

  it("recovers when play() works, and a later freeze starts a fresh watch", () => {
    const actions = run([[0, 5.2], [1500, 5.2], [2000, 5.7], [3500, 7.2], [5000, 7.2], [6500, 7.2]]);
    expect(actions).toEqual(["none", "retry", "none", "none", "retry", "reload"]);
  });

  it("is wired into the new wave and the neighbors, with a large icon-only button", () => {
    const clip = readFileSync("components/WaveClip.tsx", "utf8");
    expect(clip).toContain("stallWatchdog");
    expect(clip).toContain("stallStep(");
    expect(clip).toContain('data-testid="stall-play"');
    expect(clip).toContain('error.name === "NotAllowedError"');
    const stallButton = clip.slice(clip.indexOf('data-testid="stall-play"'), clip.indexOf("</button>", clip.indexOf('data-testid="stall-play"')));
    expect(stallButton).toContain("<svg");
    expect(stallButton).not.toMatch(/>\s*Play\s*</);
    expect(readFileSync("components/PlaceBoard.tsx", "utf8")).toContain("stallWatchdog");
    expect(readFileSync("components/RewatchSequence.tsx", "utf8")).toContain("stallWatchdog");
  });

  it("recovers a frozen element even when play() resolves: nudge, reload, and a tap that reloads inside the gesture (GD-45 N2)", () => {
    const clip = readFileSync("components/WaveClip.tsx", "utf8");
    const nudge = clip.slice(clip.indexOf("function nudge("), clip.indexOf("function reloadAndPlay("));
    expect(nudge.indexOf("node.pause()")).toBeGreaterThan(0);
    expect(nudge.indexOf("node.currentTime = at")).toBeGreaterThan(nudge.indexOf("node.pause()"));
    expect(nudge.indexOf("node.play()")).toBeGreaterThan(nudge.indexOf("node.currentTime = at"));
    const reload = clip.slice(clip.indexOf("function reloadAndPlay("), clip.indexOf("export function WaveClip"));
    const order = ["const at = node.currentTime", "node.pause()", "node.load()", "node.currentTime = at", "node.play()"].map((part) => reload.indexOf(part));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // The tap does the reload itself, not "play() and hope".
    const tap = clip.slice(clip.indexOf("const resumeFromStall"), clip.indexOf("// A play() that was refused"));
    expect(tap).toContain("reloadAndPlay(node)");
    expect(tap).not.toContain(".then(");
    expect(clip).toContain('step.action === "reload"');
  });

  it("caps the sticky new wave on desktop and makes the clip boxes real blocks (A3)", () => {
    const board = readFileSync("components/PlaceBoard.tsx", "utf8");
    expect(board).toContain("block aspect-video");
    expect(board).toContain("md:max-h-[min(24svh,14rem)]");
    expect(readFileSync("components/RewatchSequence.tsx", "utf8")).toContain("block aspect-video");
  });
});
