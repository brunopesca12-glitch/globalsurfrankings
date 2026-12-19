import { beforeEach, describe, expect, it, vi } from "vitest";

const generateTextMock = vi.hoisted(() => vi.fn());
vi.mock("ai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("ai")>();
  return { ...actual, generateText: generateTextMock };
});
import { VISION_MODEL, waveVisionFromEnv } from "@/lib/vision";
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
import { SURE_AT, JUST_UNDER, UNDER_CLEAR } from "./fixtures/desk-rules.test-values";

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
    expect(judgeModality("best-tube", seen({ tube: "no" })).outcome).toBe("refused");
  });
});

describe("Pool refusal confidence (Kai 08/12 14:02)", () => {
  it("uses the free-tier model google/gemini-2.5-flash", () => {
    expect(VISION_MODEL).toBe("google/gemini-2.5-flash");
  });

  it("refuses a pool reading in Best Tube when sure, with the Pool Ride resubmit", () => {
    for (const confidence of [SURE_AT, 0.95, 1]) {
      expect(submit("best-tube", seen({ setting: "pool", confidence })), String(confidence)).toEqual({
        ok: false,
        error: POOL_GOES_IN_POOL_RIDE.en,
        goTo: "wave-pool",
      });
    }
  });

  it("sends a pool reading below the refusal confidence in Best Tube to the desk, never cleared", () => {
    for (const confidence of [JUST_UNDER, UNDER_CLEAR, 0.5]) {
      expect(submit("best-tube", seen({ setting: "pool", confidence })), String(confidence)).toMatchObject({
        ok: true,
        reviewStatus: "PENDING_REVIEW",
      });
    }
  });

});


describe("gateway failure through the real vision provider", () => {
  beforeEach(() => generateTextMock.mockReset());
  it("returns no reading and logs the error, so the wave goes to the desk", async () => {
    const vision = waveVisionFromEnv({ VERCEL: "1" })!;
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    for (const failure of [
      Object.assign(new Error("Free tier users do not have access to this model"), { name: "GatewayInternalServerError", statusCode: 403 }),
      Object.assign(new Error("model not found"), { name: "GatewayModelNotFoundError", statusCode: 404 }),
      Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" }),
    ]) {
      generateTextMock.mockRejectedValueOnce(failure);
      const observation = await vision.classify([{ mimeType: "image/jpeg", bytes: new Uint8Array(200) }]);
      expect(observation).toBeNull();
      expect(submit("best-tube", observation)).toMatchObject({ ok: true, reviewStatus: "PENDING_REVIEW" });
    }
    expect(spy.mock.calls.filter((call) => String(call[0]).includes("vision gateway failed")).length).toBe(3);
    spy.mockRestore();
  });

  it("passes a pool reading from the gateway through to a refusal in Best Tube", async () => {
    generateTextMock.mockResolvedValueOnce({ text: '{"setting":"pool","stance":"frontside","tube":"yes","aerial":"no","size":"small","paddleIn":"yes","confidence":0.93}' });
    const vision = waveVisionFromEnv({ VERCEL: "1" })!;
    const observation = await vision.classify([{ mimeType: "image/jpeg", bytes: new Uint8Array(200) }]);
    expect(generateTextMock.mock.calls[0]![0].model).toBeDefined();
    expect(submit("best-tube", observation)).toEqual({ ok: false, error: POOL_GOES_IN_POOL_RIDE.en, goTo: "wave-pool" });
  });
});
