import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { InsertDemo } from "@/components/InsertDemo";
import { homeDemoClips, parseHomeDemoClipIds, playableHomeDemoEntryIds, resolveHomeDemoClips } from "@/lib/demo-clips";

const A = "cmx9a0a87001mmk7hexjhz7za";
const B = "cmx9a0ay8001qmk7hg4b913j5";
const C = "cmx9a0bee001umk7h9zibbs7d";
const D = "cmx9a0buk001ymk7htmrs4tz5";
const ELEVEN = [
  A,
  B,
  C,
  D,
  "cmx9a0car0022mk7h8e98l8k6",
  "cmx9a0cqx0026mk7h4bv7nzbw",
  "cmx9a0d73002amk7h7x9w78wy",
  "cmx9a0dna002emk7hr4srr7xn",
  "cmx9a0f08002ymk7hssxh37ad",
  "cmx9a0fdc0034mk7h5csilga5",
  "cmx9a0fa20032mk7h3lfh2ovf",
];

const PREVIEW = { VERCEL_ENV: "preview", GSR_DEMO_CLIP_ENTRY_IDS: ELEVEN.join(",") };
const THREE = { VERCEL_ENV: "preview", GSR_DEMO_CLIP_ENTRY_IDS: [A, B, C].join(",") };

describe("homeDemoClips", () => {
  it("ignores the env var in production and falls back to the current demo", () => {
    expect(homeDemoClips({ VERCEL_ENV: "production", GSR_DEMO_CLIP_ENTRY_IDS: ELEVEN.join(",") })).toBeUndefined();
    expect(homeDemoClips({ VERCEL_ENV: "production", GSR_DEMO_CLIP_ENTRY_IDS: [A, B, C].join(",") })).toBeUndefined();
  });

  it("accepts three or more valid ids and uses the first three slots", () => {
    expect(parseHomeDemoClipIds(ELEVEN.join(","))).toEqual(ELEVEN);
    expect(homeDemoClips(PREVIEW)).toEqual({
      ocean: `/media/entries/${A}`,
      sand: `/media/entries/${B}`,
      foam: `/media/entries/${C}`,
    });
    expect(homeDemoClips(THREE)).toEqual({
      ocean: `/media/entries/${A}`,
      sand: `/media/entries/${B}`,
      foam: `/media/entries/${C}`,
    });
  });

  it("falls back when ids are missing, too few, or malformed", () => {
    expect(homeDemoClips({ VERCEL_ENV: "preview" })).toBeUndefined();
    expect(homeDemoClips({ VERCEL_ENV: "preview", GSR_DEMO_CLIP_ENTRY_IDS: "" })).toBeUndefined();
    expect(homeDemoClips({ VERCEL_ENV: "preview", GSR_DEMO_CLIP_ENTRY_IDS: [A, B].join(",") })).toBeUndefined();
    expect(
      homeDemoClips({ VERCEL_ENV: "preview", GSR_DEMO_CLIP_ENTRY_IDS: [A, B, "NOT-A-VALID-ENTRY-ID!"].join(",") }),
    ).toBeUndefined();
    expect(
      homeDemoClips({
        VERCEL_ENV: "preview",
        GSR_DEMO_CLIP_ENTRY_IDS: [A, B, C, "cmx-broken"].join(","),
      }),
    ).toBeUndefined();
  });
});

describe("resolveHomeDemoClips", () => {
  it("still ignores production even when every id is present", async () => {
    const env = { VERCEL_ENV: "production", GSR_DEMO_CLIP_ENTRY_IDS: ELEVEN.join(",") };
    await expect(resolveHomeDemoClips(env, () => new Set(ELEVEN))).resolves.toBeUndefined();
  });

  it("returns the first three clips when every id is present and playable", async () => {
    await expect(resolveHomeDemoClips(PREVIEW, () => new Set(ELEVEN))).resolves.toEqual({
      ocean: `/media/entries/${A}`,
      sand: `/media/entries/${B}`,
      foam: `/media/entries/${C}`,
    });
  });

  it("falls back to the current demo when any id is missing or unplayable, and never throws", async () => {
    await expect(
      resolveHomeDemoClips(PREVIEW, (ids) => new Set(ids.filter((id) => id !== ELEVEN[4]))),
    ).resolves.toBeUndefined();
    await expect(resolveHomeDemoClips(PREVIEW, () => new Set([A, B]))).resolves.toBeUndefined();
    await expect(
      resolveHomeDemoClips(PREVIEW, async () => {
        throw new Error("lookup failed");
      }),
    ).resolves.toBeUndefined();
    await expect(
      resolveHomeDemoClips({ VERCEL_ENV: "preview", GSR_DEMO_CLIP_ENTRY_IDS: "broken" }, () => new Set(["broken"])),
    ).resolves.toBeUndefined();
  });

  it("treats a stand-in URL with no media as unplayable", () => {
    const ids = playableHomeDemoEntryIds([
      { id: A, videoUrl: "/media/entries/" + A, media: null },
      { id: B, videoUrl: "https://video.gsr.surf/demo/small-beach-break/ana-luz", media: null },
      { id: C, videoUrl: "/demo-waves/ocean.mp4", media: { entryId: C } },
    ]);
    expect(ids.has(A)).toBe(true);
    expect(ids.has(B)).toBe(false);
    expect(ids.has(C)).toBe(true);
  });
});

describe("InsertDemo fallback", () => {
  it("plays the shipped stand-ins when clips are omitted, and the given urls when they are passed", () => {
    const fallback = renderToStaticMarkup(createElement(InsertDemo, { locale: "en" }));
    expect(fallback).toContain("/demo-waves/ocean.mp4");
    expect(fallback).toContain("/demo-waves/sand.mp4");
    expect(fallback).toContain("/demo-waves/foam.mp4");
    const clips = {
      ocean: `/media/entries/${A}`,
      sand: `/media/entries/${B}`,
      foam: `/media/entries/${C}`,
    };
    const live = renderToStaticMarkup(createElement(InsertDemo, { locale: "en", clips }));
    expect(live).toContain(`/media/entries/${A}`);
    expect(live).toContain(`/media/entries/${B}`);
    expect(live).toContain(`/media/entries/${C}`);
    expect(live).not.toContain("/demo-waves/ocean.mp4");
  });
});
