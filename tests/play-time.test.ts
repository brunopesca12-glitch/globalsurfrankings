import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  advancePlayClock,
  breakPlayClock,
  NEIGHBOR_WATCH_MS,
  PLAY_CLOCK_START,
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
