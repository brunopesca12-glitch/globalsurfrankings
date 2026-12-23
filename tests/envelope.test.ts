import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ENVELOPE_TIMING,
  envelopeCaption,
  envelopeDownloadName,
  envelopeIsCurrent,
  envelopedMediaHref,
  isEnvelopedPath,
  readSpot,
  spotCopy,
  publicPlayback,
  skipEnvelopeCards,
} from "@/lib/envelope";

describe("envelope caption comes only from the entry row", () => {
  it("builds modality · division, the stored name and the stored spot", () => {
    expect(
      envelopeCaption({ themeName: "Pool Ride", category: "OPEN", sex: "M", displayName: "Theo Lambert", spot: "demo break" }),
    ).toEqual({ title: "Pool Ride · Men's Open", tag: "POOL RIDE · MEN'S OPEN", name: "Theo Lambert", spot: "demo break" });
  });

  it("keeps accents and leaves line 3 empty when no spot was stored", () => {
    expect(
      envelopeCaption({ themeName: "Pool Ride", category: "OPEN", sex: "W", displayName: " Otávio Rezende ", spot: null }),
    ).toEqual({ title: "Pool Ride · Women's Open", tag: "POOL RIDE · WOMEN'S OPEN", name: "Otávio Rezende", spot: "" });
  });

  it("keeps the cover and the back cover fully readable for 1.5 s, with the cross-fade after that still time", () => {
    expect(ENVELOPE_TIMING.introS - ENVELOPE_TIMING.crossfadeS).toBe(1.5);
    expect(ENVELOPE_TIMING.outroS - ENVELOPE_TIMING.crossfadeS).toBe(1.5);
  });
});

describe("only enveloped/ paths are served as envelopes", () => {
  it("accepts an enveloped/ mp4", () => {
    expect(isEnvelopedPath("enveloped/cmx9a0ay8001qmk7hg4b913j5-AbC123.mp4")).toBe(true);
    expect(envelopeIsCurrent("enveloped/cmx9a0ay8001qmk7hg4b913j5-AbC123.mp4")).toBe(false);
    expect(envelopeIsCurrent("enveloped/cmx9a0ay8001qmk7hg4b913j5-read15-AbC123.mp4")).toBe(true);
  });
  it.each([
    null,
    undefined,
    "",
    "waves/C0010-full-720p.mp4",
    "entries/wave-1.mp4",
    "enveloped/../waves/x.mp4",
    "enveloped//x.mp4",
    "enveloped/x.mov",
  ])("refuses %s", (path) => {
    expect(isEnvelopedPath(path)).toBe(false);
  });
  it("links to the enveloped route and its download", () => {
    expect(envelopedMediaHref("abc")).toBe("/media/entries/abc/enveloped");
    expect(envelopedMediaHref("abc", true)).toBe("/media/entries/abc/enveloped?download=1");
    expect(envelopeDownloadName("Theo Lambert!", "cmx9")).toBe("gsr-theo-lambert-cmx9.mp4");
  });
});

describe("where the wave was surfed is required", () => {
  it("refuses empty or blank", () => {
    expect(readSpot(null)).toEqual({ ok: false });
    expect(readSpot("   ")).toEqual({ ok: false });
    expect(readSpot("x")).toEqual({ ok: false });
  });
  it("trims, collapses spaces and caps at 80", () => {
    expect(readSpot("  Itacoatiara   Niterói ")).toEqual({ ok: true, spot: "Itacoatiara Niterói" });
    const long = readSpot("a".repeat(120));
    expect(long.ok && long.spot.length).toBe(80);
  });
  it("has EN and PT copy", () => {
    expect(spotCopy("en").label).toBe("Where the wave was surfed");
    expect(spotCopy("pt").label).toBe("Onde a onda foi surfada");
  });
});

describe("public pages play the envelope, thumbnails stay a surf frame (Bruno 08/12 20:45)", () => {
  it("plays the enveloped copy and offers the original at 0.5 s for the thumbnail", () => {
    expect(publicPlayback("abc", true, "/media/entries/abc")).toEqual({
      src: "/media/entries/abc/enveloped",
      posterFrame: "/media/entries/abc#t=0.5",
      enveloped: true,
    });
  });
  it("falls back to the original when there is no envelope", () => {
    expect(publicPlayback("abc", false, "/media/entries/abc")).toEqual({
      src: "/media/entries/abc",
      posterFrame: null,
      enveloped: false,
    });
  });
});

describe("every public entry player is wired to the envelope with a surf-frame thumbnail", () => {
  const read = (path: string) => readFileSync(path, "utf8");
  it("the watch page /waves/[id] plays the enveloped copy", () => {
    const page = read("app/waves/[id]/page.tsx");
    expect(page).toContain("publicPlayback(video.id, isEnvelopedPath(video.media?.envelopedPath), video.videoUrl)");
    expect(page).toContain("<WavePlayer url={playback.src ?? video.videoUrl}");
    expect(page).toContain("surfPoster={playback.posterFrame}");
  });
  it("Waves and Rankings pass the surf-frame thumbnail", () => {
    expect(read("app/ranking/page.tsx")).toContain("surfPoster={playback.posterFrame}");
  });
  it("judging screens are not wired to the envelope", () => {
    for (const file of ["components/PlaceBoard.tsx", "components/StackFeed.tsx", "app/judge/ballot/page.tsx"]) {
      expect(read(file)).not.toContain("enveloped");
      expect(read(file)).not.toContain("surfPoster");
    }
  });
});

describe("platform playback of the envelope skips the opening and closing cards", () => {
  it("jumps to the wave from the opening card and from the closing card", () => {
    expect(skipEnvelopeCards(0, 18)).toBe(1.8);
    expect(skipEnvelopeCards(0.5, 18)).toBe(1.8);
    expect(skipEnvelopeCards(3, 18)).toBeNull();
    expect(skipEnvelopeCards(16.9, 18)).toBe(1.8);
    expect(skipEnvelopeCards(16.4, 18)).toBeNull();
  });
});

describe("download icon overlay on the envelope player (Kai 08/12 21:23)", () => {
  const read = (path: string) => readFileSync(path, "utf8");
  it("downloads the enveloped copy through the existing enveloped route", () => {
    const overlay = read("components/EnvelopeDownload.tsx");
    expect(overlay).toContain("href={envelopedMediaHref(entryId, true)}");
    expect(overlay).toContain('data-testid="envelope-download"');
    expect(envelopedMediaHref("abc", true)).toBe("/media/entries/abc/enveloped?download=1");
  });
  it("sits bottom-left next to the lower third, above the native control bar", () => {
    const overlay = read("components/EnvelopeDownload.tsx");
    expect(overlay).toContain("bottom-[9%]");
    expect(overlay).toContain("left-[29%]");
  });
  it("is on the watch page, Waves and Rankings, only when the envelope exists", () => {
    expect(read("app/waves/[id]/page.tsx")).toContain("{playback.enveloped ? <EnvelopeDownload entryId={video.id}");
    expect(read("app/ranking/page.tsx")).toContain("{playback.enveloped ? <EnvelopeDownload entryId={row.clipEntryId}");
  });
  it("is not on the judging screen", () => {
    for (const file of ["components/PlaceBoard.tsx", "components/StackFeed.tsx", "app/judge/ballot/page.tsx"]) {
      expect(read(file)).not.toContain("EnvelopeDownload");
    }
  });
});

describe("download text link next to the name on the watch page (Kai 09/12 10:28, item C)", () => {
  const read = (path: string) => readFileSync(path, "utf8");
  it("adds the #206-style link beside the modality line under the name, only when the envelope exists", () => {
    const page = read("app/waves/[id]/page.tsx");
    expect(page).toContain('data-testid="watch-download"');
    expect(page).toContain("{playback.enveloped ? (");
    expect(page).toContain("href={envelopedMediaHref(video.id, true)}");
  });
  it("keeps the #206 text links on Waves and Rankings and the overlay on all three", () => {
    expect(read("app/ranking/page.tsx")).toContain('data-testid="ranking-download"');
    for (const f of ["app/waves/[id]/page.tsx", "app/ranking/page.tsx"]) {
      expect(read(f)).toContain("<EnvelopeDownload ");
    }
  });
});
