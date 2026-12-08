import { describe, expect, it } from "vitest";
import { THEMES, themeBySlug } from "@/lib/catalogue";
import { decideEntry } from "@/lib/entry-rules";
import {
  judgeModality,
  OCEAN_NOT_IN_POOL_RIDE,
  POOL_GOES_IN_POOL_RIDE,
  refusalGoTo,
  type WaveObservation,
} from "@/lib/modality";
import { decideSubmission } from "@/lib/submission-check";

// Bruno, 08/12 13:00: a pool wave is never accepted outside Pool Ride.

function seen(partial: Partial<WaveObservation>): WaveObservation {
  return { setting: "ocean", stance: "frontside", tube: "yes", aerial: "yes", size: "small", paddleIn: "yes", confidence: 0.9, ...partial };
}

const entry = (slug: string, environment: "OCEAN" | "POOL") =>
  decideEntry({
    environment,
    theme: themeBySlug(slug)!,
    category: "OPEN",
    existingWeeks: [],
    isoYear: 2026,
    isoWeek: 50,
    today: "2026-12-08",
    videoUrl: "https://video.gsr.surf/demo/wave",
    poolTollCents: 0,
  });

const submit = (themeSlug: string, observation: WaveObservation | null, locale: "en" | "pt" = "en") =>
  decideSubmission({
    attested: true,
    themeSlug,
    videoUrl: null,
    contentSha256: "pool-ride-only-test",
    frameHashes: ["0123456789abcdef"],
    readable: true,
    known: [],
    observation,
    visionConfigured: true,
    locale,
  });

const OCEAN_THEMES = THEMES.filter((theme) => theme.slug !== "wave-pool");

describe("Pool Ride only (declared environment)", () => {
  it("makes every title except Pool Ride ocean-only, with Best Aerial unchanged", () => {
    expect(OCEAN_THEMES.map((theme) => theme.slug).sort()).toEqual(
      ["backside", "best-aerial", "best-small-wave", "best-tube", "biggest-paddle-in", "frontside"].sort(),
    );
    for (const theme of OCEAN_THEMES) expect(theme.oceanOnly && !theme.poolOnly, theme.slug).toBe(true);
    expect(themeBySlug("best-aerial")).toMatchObject({ oceanOnly: true, poolOnly: false, note: "Ocean only." });
    expect(themeBySlug("wave-pool")).toMatchObject({ oceanOnly: false, poolOnly: true });
  });

  it("refuses a POOL wave in every ocean title and takes it in Pool Ride", () => {
    for (const theme of OCEAN_THEMES) {
      expect(entry(theme.slug, "POOL"), theme.slug).toEqual({ ok: false, code: "ENVIRONMENT" });
      expect(entry(theme.slug, "OCEAN").ok, theme.slug).toBe(true);
    }
    expect(entry("wave-pool", "POOL").ok).toBe(true);
    expect(entry("wave-pool", "OCEAN")).toEqual({ ok: false, code: "ENVIRONMENT" });
  });
});

describe("Pool Ride only (vision check)", () => {
  it("refuses a sure pool reading in every ocean title: no entry, nothing held, and a Pool Ride resubmit", () => {
    for (const theme of OCEAN_THEMES) {
      const decision = submit(theme.slug, seen({ setting: "pool" }));
      expect(decision, theme.slug).toEqual({ ok: false, error: POOL_GOES_IN_POOL_RIDE.en, goTo: "wave-pool" });
    }
    expect(POOL_GOES_IN_POOL_RIDE.en).toBe("Pool waves go in Pool Ride.");
    expect(submit("best-tube", seen({ setting: "pool" }), "pt")).toEqual({
      ok: false,
      error: "Ondas de piscina vão em Pool Ride.",
      goTo: "wave-pool",
    });
    expect(refusalGoTo(POOL_GOES_IN_POOL_RIDE.en)).toBe("wave-pool");
    expect(refusalGoTo(POOL_GOES_IN_POOL_RIDE.pt)).toBe("wave-pool");
    expect(refusalGoTo("Something else.")).toBeUndefined();
  });

  it("refuses a sure ocean reading in Pool Ride with the mirror message and no resubmit target", () => {
    expect(submit("wave-pool", seen({ setting: "ocean" }))).toEqual({ ok: false, error: OCEAN_NOT_IN_POOL_RIDE.en });
    expect(submit("wave-pool", seen({ setting: "ocean" }), "pt")).toEqual({ ok: false, error: OCEAN_NOT_IN_POOL_RIDE.pt });
    expect(refusalGoTo(OCEAN_NOT_IN_POOL_RIDE.en)).toBeUndefined();
  });

  it("accepts a pool reading in Pool Ride", () => {
    expect(submit("wave-pool", seen({ setting: "pool" }))).toMatchObject({ ok: true, reviewStatus: "CLEAR", modalityCheck: "FIT" });
  });

  it("keeps unknown and unsure readings with the desk, as before", () => {
    expect(submit("best-tube", seen({ setting: "unknown" }))).toMatchObject({ ok: true, reviewStatus: "PENDING_REVIEW" });
    expect(submit("best-tube", seen({ setting: "pool", confidence: 0.4 }))).toMatchObject({ ok: true, reviewStatus: "PENDING_REVIEW" });
    expect(submit("wave-pool", seen({ setting: "unknown" }))).toMatchObject({ ok: true, reviewStatus: "PENDING_REVIEW" });
    expect(judgeModality("best-tube", seen({ tube: "no" })).outcome).toBe("unfit");
  });
});
