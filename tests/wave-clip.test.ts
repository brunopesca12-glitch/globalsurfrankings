import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/actions/feed", () => ({
  answerGuestDuel: async () => null,
  setVoteConfidence: async () => false,
  voteCalibration: async () => ({ ok: false }),
  voteLive: async () => ({ ok: false }),
  voteSeat: async () => ({ ok: false }),
}));

vi.mock("@/app/actions/review", () => ({
  flagPublished: async () => ({ error: null, sent: false }),
}));

import { BlindWave } from "@/components/BlindWave";
import { clipPlayedThrough, GuestEye } from "@/components/DuelStage";
import { WaveClip, waveShouldPlay } from "@/components/WaveClip";
import { WavePlayer } from "@/components/WavePlayer";

const WAVE_FILES = [
  "components/BallotDesk.tsx",
  "components/BlindWave.tsx",
  "components/DuelStage.tsx",
  "components/HeroBackdrop.tsx",
  "components/InsertDemo.tsx",
  "components/PlaceBoard.tsx",
  "components/RankSet.tsx",
  "components/RewatchSequence.tsx",
  "components/WavePlayer.tsx",
];

const KEEPS_CONTROLS = [
  "components/BallotDesk.tsx",
  "components/BlindWave.tsx",
  "components/DuelStage.tsx",
  "components/InsertDemo.tsx",
  "components/PlaceBoard.tsx",
  "components/RankSet.tsx",
  "components/RewatchSequence.tsx",
  "components/WavePlayer.tsx",
];

function tsxFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...tsxFiles(full));
    else if (entry.name.endsWith(".tsx")) out.push(full);
  }
  return out;
}

function videoTag(markup: string): string {
  const match = markup.match(/<video\b[^>]*>/);
  return match?.[0] ?? "";
}

describe("wave clips", () => {
  it("plays every wave video muted and looping, and keeps controls where they already were", () => {
    const videos = [...tsxFiles("app"), ...tsxFiles("components")].filter((file) =>
      readFileSync(file, "utf8").includes("<video"),
    );
    expect(videos.map((file) => file.split(path.sep).join("/")).sort()).toEqual([
      "components/ReviewWavePlayer.tsx",
      "components/WaveClip.tsx",
      "components/desktop/EnvelopedVideo.tsx",
    ]);
    const reviewPlayer = readFileSync("components/ReviewWavePlayer.tsx", "utf8");
    expect(reviewPlayer).toContain("controls");
    expect(reviewPlayer).toContain("playsInline");
    expect(reviewPlayer).not.toMatch(/\bautoPlay\b|\bloop\b|\bmuted\b/);
    expect(reviewPlayer).not.toMatch(/scaleX|hflip|vflip|\brotate\b/);
    expect(reviewPlayer).toContain("/admin/review/media/");
    const envelope = readFileSync("components/desktop/EnvelopedVideo.tsx", "utf8");
    expect(envelope).toContain("muted");
    expect(envelope).toContain("loop");
    expect(envelope).toContain("playsInline");
    expect(videoTag(envelope)).not.toContain("controls");
    expect(envelope).not.toMatch(/scaleX|hflip|vflip|\brotate\b/);

    const clip = readFileSync("components/WaveClip.tsx", "utf8");
    expect(clip).toContain("node.muted = true");
    expect(clip).toContain("autoPlay");
    expect(clip).toContain("muted");
    expect(clip).toContain("loop");
    expect(clip).toContain("playsInline");
    expect(clip).toContain("IntersectionObserver");
    expect(clip).toContain('"(prefers-reduced-motion: reduce)"');
    expect(clip).toContain('aria-label="Play"');

    for (const file of WAVE_FILES) {
      const source = readFileSync(file, "utf8");
      expect(source).toContain("<WaveClip");
      expect(source).not.toContain("<video");
    }
    for (const file of KEEPS_CONTROLS) {
      expect(readFileSync(file, "utf8")).toContain("controls");
    }
    expect(readFileSync("components/HeroBackdrop.tsx", "utf8")).not.toContain("controls");
    expect(readFileSync("components/DuelStage.tsx", "utf8")).toContain("controls={active}");

    const withControls = videoTag(renderToStaticMarkup(createElement(WaveClip, { src: "/demo-waves/foam.mp4", controls: true })));
    const bare = videoTag(renderToStaticMarkup(createElement(WaveClip, { src: "/demo-waves/foam.mp4" })));
    for (const tag of [withControls, bare]) {
      const lower = tag.toLowerCase();
      expect(lower).toContain("autoplay");
      expect(lower).toContain("muted");
      expect(lower).toContain("loop");
      expect(lower).toContain("playsinline");
    }
    expect(withControls).toContain("controls");
    expect(bare).not.toContain("controls");

    const player = renderToStaticMarkup(createElement(WavePlayer, { url: "/uploads/reef.mp4", title: "Reef" }));
    expect(videoTag(player)).toContain("controls");
    expect(videoTag(player).toLowerCase()).toContain("autoplay");
    expect(player).toContain("Play Reef");

    const blind = renderToStaticMarkup(
      createElement(BlindWave, { mediaHref: "/judge/media/ballot/drawn", url: "/uploads/reef.mp4", title: "Reef" }),
    );
    expect(videoTag(blind)).toContain("controls");
    expect(videoTag(blind)).toContain("loop");

    const guest = renderToStaticMarkup(
      createElement(GuestEye, { duels: [{ id: "duel-1", leftSrc: "/a.mp4", rightSrc: "/b.mp4" }], locale: "en" }),
    );
    const guestVideos = guest.match(/<video\b[^>]*>/g) ?? [];
    expect(guestVideos).toHaveLength(2);
    for (const tag of guestVideos) {
      const lower = tag.toLowerCase();
      expect(lower).toContain("autoplay");
      expect(lower).toContain("muted");
      expect(lower).toContain("loop");
      expect(lower).toContain("playsinline");
    }
    expect(guestVideos.filter((tag) => tag.includes("controls"))).toHaveLength(1);
  });

  it("still hands a duel to the next wave when the looping clip reaches the end", () => {
    expect(clipPlayedThrough({ duration: Number.NaN, currentTime: 1 })).toBe(false);
    expect(clipPlayedThrough({ duration: 0, currentTime: 0 })).toBe(false);
    expect(clipPlayedThrough({ duration: 10, currentTime: 0 })).toBe(false);
    expect(clipPlayedThrough({ duration: 10, currentTime: 9.6 })).toBe(false);
    expect(clipPlayedThrough({ duration: 10, currentTime: 9.7 })).toBe(true);
    expect(clipPlayedThrough({ duration: 10, currentTime: 10 })).toBe(true);
    expect(clipPlayedThrough({ duration: 0.2, currentTime: 0.05 })).toBe(false);
    expect(clipPlayedThrough({ duration: 0.2, currentTime: 0.1 })).toBe(true);
    const duel = readFileSync("components/DuelStage.tsx", "utf8");
    expect(duel).toContain("onTimeUpdate={(event) => handOff(event.currentTarget)}");
    expect(duel).toContain("onEnded={() => handOff()}");
    expect(duel).toContain("node.muted = true");
    expect(duel).toContain("node.pause()");
    expect(duel).toContain("hold={!active}");
  });

  it("plays only while the clip is visible, and waits for Play when motion is reduced", () => {
    expect(waveShouldPlay({ reducedMotion: false, visible: true, hold: false, userPlayed: false })).toBe(true);
    expect(waveShouldPlay({ reducedMotion: false, visible: false, hold: false, userPlayed: false })).toBe(false);
    expect(waveShouldPlay({ reducedMotion: false, visible: true, hold: true, userPlayed: false })).toBe(false);
    expect(waveShouldPlay({ reducedMotion: true, visible: true, hold: false, userPlayed: false })).toBe(false);
    expect(waveShouldPlay({ reducedMotion: true, visible: true, hold: false, userPlayed: true })).toBe(true);
    expect(waveShouldPlay({ reducedMotion: true, visible: false, hold: false, userPlayed: true })).toBe(false);
    expect(waveShouldPlay({ reducedMotion: true, visible: true, hold: true, userPlayed: true })).toBe(false);

    const paused = renderToStaticMarkup(
      createElement(WaveClip, { src: "/demo-waves/foam.mp4", poster: "/hero/hero.jpg" }),
    );
    const tag = videoTag(paused);
    expect(tag.toLowerCase()).toContain("autoplay");
    expect(paused).toContain('poster="/hero/hero.jpg"');
    expect(paused).not.toContain('aria-label="Play"');
    expect(readFileSync("components/WaveClip.tsx", "utf8")).toContain("node.pause()");
    expect(readFileSync("components/WaveClip.tsx", "utf8")).toContain('preload={showPlay ? "metadata" : props.preload}');
  });
});
