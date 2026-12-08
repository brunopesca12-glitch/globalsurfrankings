import { describe, expect, it } from "vitest";
import {
  ENVELOPE_TIMING,
  envelopeCaption,
  envelopeDownloadName,
  envelopedMediaHref,
  isEnvelopedPath,
  readSpot,
  spotCopy,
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

  it("uses the Art. 32 timings", () => {
    expect(ENVELOPE_TIMING.introS).toBeLessThanOrEqual(1.0);
    expect(ENVELOPE_TIMING.outroS).toBeLessThanOrEqual(1.5);
  });
});

describe("only enveloped/ paths are served as envelopes", () => {
  it("accepts an enveloped/ mp4", () => {
    expect(isEnvelopedPath("enveloped/cmx9a0ay8001qmk7hg4b913j5-AbC123.mp4")).toBe(true);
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
