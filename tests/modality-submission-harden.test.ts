import { describe, expect, it } from "vitest";
import { THEMES, themeBySlug } from "@/lib/catalogue";
import {
  judgeModality,
  judgeTheme,
  NO_AERIAL,
  NOT_PADDLE_IN,
  noTubeRefusal,
  OCEAN_NOT_IN_POOL_RIDE,
  POOL_GOES_IN_POOL_RIDE,
  refusalGoTo,
  SAME_TITLE,
  type WaveObservation,
} from "@/lib/modality";
import { decideSubmission } from "@/lib/submission-check";
import { TUBE_READING, visionPrompt } from "@/lib/vision";
import { JUST_UNDER, SURE_AT, UNDER_CLEAR } from "./fixtures/desk-rules.test-values";

function seen(partial: Partial<WaveObservation> = {}): WaveObservation {
  return {
    setting: "ocean",
    stance: "frontside",
    tube: "yes",
    aerial: "yes",
    size: "medium",
    paddleIn: "yes",
    confidence: 0.95,
    stillRiding: "no",
    startsMidRide: "no",
    direction: "unknown",
    ...partial,
  };
}

const submit = (themeSlug: string, observation: WaveObservation | null, extra: { visionConfigured?: boolean; readable?: boolean; frameHashes?: string[] | null } = {}) =>
  decideSubmission({
    attested: true,
    themeSlug,
    videoUrl: extra.readable === false ? "https://youtu.be/abc" : null,
    contentSha256: extra.readable === false ? null : "harden-modality",
    frameHashes: extra.frameHashes === undefined ? ["0123456789abcdef"] : extra.frameHashes,
    readable: extra.readable ?? true,
    known: [],
    observation,
    visionConfigured: extra.visionConfigured ?? true,
  });

describe("clear modality mismatches are refused at submission", () => {
  it("refuses a pool wave in every ocean modality and offers Pool Tube", () => {
    for (const theme of THEMES.filter((item) => item.oceanOnly)) {
      expect(submit(theme.slug, seen({ setting: "pool" })), theme.slug).toEqual({
        ok: false,
        error: POOL_GOES_IN_POOL_RIDE.en,
        goTo: "pool-tube",
      });
    }
  });

  it("refuses an ocean wave in every pool modality", () => {
    for (const theme of THEMES.filter((item) => item.poolOnly)) {
      const stance = theme.criteria.stance ?? "unknown";
      expect(submit(theme.slug, seen({ setting: "ocean", stance })), theme.slug).toEqual({
        ok: false,
        error: OCEAN_NOT_IN_POOL_RIDE.en,
      });
    }
  });

  it("refuses a clear no-tube reading in every tube modality", () => {
    for (const slug of ["tube", "tube-of-consequence", "step-off-tube", "pool-tube"] as const) {
      const setting = themeBySlug(slug)!.poolOnly ? "pool" : "ocean";
      const decision = submit(slug, seen({ setting, tube: "no", stance: "unknown" }));
      expect(decision, slug).toMatchObject({ ok: false, goTo: SAME_TITLE });
      if (!decision.ok) expect(decision.error).toBe(noTubeRefusal(slug, "unknown").en);
    }
  });

  it("refuses a clear no-aerial reading in Aerial and Pool Aerial", () => {
    expect(submit("aerial", seen({ aerial: "no" }))).toEqual({ ok: false, error: NO_AERIAL.en, goTo: SAME_TITLE });
    expect(submit("pool-aerial", seen({ setting: "pool", aerial: "no" }))).toEqual({
      ok: false,
      error: NO_AERIAL.en,
      goTo: SAME_TITLE,
    });
  });

  it("refuses a tow-in in Big Wave Paddle-In", () => {
    expect(submit("big-wave-paddle-in", seen({ size: "large", paddleIn: "no" }))).toEqual({
      ok: false,
      error: NOT_PADDLE_IN.en,
      goTo: SAME_TITLE,
    });
  });

  it("refuses size, direction and stance the chosen modality does not accept", () => {
    expect(submit("big-wave-paddle-in", seen({ size: "small", paddleIn: "yes" }))).toMatchObject({
      ok: false,
      goTo: "small-beach-break",
    });
    expect(submit("small-beach-break", seen({ size: "large" }))).toMatchObject({ ok: false, goTo: SAME_TITLE });
    expect(submit("frontside-lines", seen({ stance: "backside" }))).toMatchObject({ ok: false, goTo: "backside-lines" });
    expect(submit("backside-lines", seen({ stance: "frontside" }))).toMatchObject({ ok: false, goTo: "frontside-lines" });
    expect(submit("pool-frontside-lines", seen({ setting: "pool", stance: "backside" }))).toMatchObject({
      ok: false,
      goTo: "pool-backside-lines",
    });
    const leftOnly = { ...themeBySlug("pool-tube")!, criteria: { setting: "pool" as const, completeRide: true, direction: "left" as const } };
    expect(judgeTheme(leftOnly, seen({ setting: "pool", tube: "yes", direction: "right" }))).toMatchObject({
      outcome: "refused",
      goTo: SAME_TITLE,
    });
  });
});

describe("doubtful readings stay accepted and held", () => {
  it("holds unknown, low-confidence, failed and missing vision without refusing", () => {
    expect(submit("pool-tube", seen({ setting: "pool", tube: "unknown" }))).toMatchObject({
      ok: true,
      reviewStatus: "PENDING_REVIEW",
    });
    expect(submit("tube", seen({ tube: "no", confidence: JUST_UNDER }))).toMatchObject({
      ok: true,
      reviewStatus: "PENDING_REVIEW",
    });
    expect(submit("pool-tube", seen({ setting: "pool", tube: "no", confidence: UNDER_CLEAR }))).toMatchObject({
      ok: true,
      reviewStatus: "PENDING_REVIEW",
    });
    expect(submit("aerial", seen({ aerial: "yes" }), { visionConfigured: false })).toMatchObject({
      ok: true,
      reviewStatus: "PENDING_REVIEW",
      modalityCheck: "UNAVAILABLE",
    });
    expect(submit("aerial", null)).toMatchObject({
      ok: true,
      reviewStatus: "PENDING_REVIEW",
      modalityCheck: "UNCERTAIN",
    });
    expect(submit("tube", seen({ setting: "unknown", tube: "yes" }))).toMatchObject({
      ok: true,
      reviewStatus: "PENDING_REVIEW",
    });
  });
});

describe("Pool Tube no-tube case with stance", () => {
  it("refuses a clear no-tube Pool Tube wave and offers Pool Frontside Lines when stance is frontside", () => {
    const observation = seen({ setting: "pool", tube: "no", stance: "frontside", aerial: "no" });
    expect(judgeModality("pool-tube", observation)).toMatchObject({
      outcome: "refused",
      goTo: "pool-frontside-lines",
    });
    const submitted = submit("pool-tube", observation);
    expect(submitted).toEqual({
      ok: false,
      error: noTubeRefusal("pool-tube", "frontside").en,
      goTo: "pool-frontside-lines",
    });
    expect(refusalGoTo(noTubeRefusal("pool-tube", "frontside").en)).toBe("pool-frontside-lines");
    expect(refusalGoTo(noTubeRefusal("pool-tube", "frontside").pt)).toBe("pool-frontside-lines");
  });

  it("offers Pool Backside Lines when a no-tube Pool Tube wave is backside", () => {
    expect(submit("pool-tube", seen({ setting: "pool", tube: "no", stance: "backside" }))).toEqual({
      ok: false,
      error: noTubeRefusal("pool-tube", "backside").en,
      goTo: "pool-backside-lines",
    });
  });

  it("keeps choose-another-video when a no-tube Pool Tube stance is not clear", () => {
    expect(submit("pool-tube", seen({ setting: "pool", tube: "no", stance: "unknown" }))).toEqual({
      ok: false,
      error: noTubeRefusal("pool-tube", "unknown").en,
      goTo: SAME_TITLE,
    });
  });

  it("offers ocean Frontside Lines or Backside Lines for a clear no-tube ocean tube wave", () => {
    expect(submit("tube", seen({ tube: "no", stance: "frontside" }))).toMatchObject({ ok: false, goTo: "frontside-lines" });
    expect(submit("tube-of-consequence", seen({ tube: "no", stance: "backside" }))).toMatchObject({
      ok: false,
      goTo: "backside-lines",
    });
  });

  it("still passes a genuine tube in Pool Tube and Tube", () => {
    expect(submit("pool-tube", seen({ setting: "pool", tube: "yes", aerial: "no" }))).toMatchObject({
      ok: true,
      reviewStatus: "CLEAR",
      modalityCheck: "FIT",
    });
    expect(submit("tube", seen({ tube: "yes" }))).toMatchObject({
      ok: true,
      reviewStatus: "CLEAR",
      modalityCheck: "FIT",
    });
    expect(judgeModality("pool-tube", seen({ setting: "pool", tube: "yes", confidence: SURE_AT })).outcome).toBe("fit");
  });
});

describe("submission reading uses the strict tube definition", () => {
  it("always sends the barrel definition, even when the base prompt already mentions a barrel", () => {
    expect(visionPrompt("look at the stills")).toContain(TUBE_READING);
    expect(visionPrompt("tube is yes when the surfer is inside the barrel")).toContain(TUBE_READING);
    expect(TUBE_READING).toContain("tube is yes only when the wave pitches over the surfer and the surfer is inside the barrel");
  });
});
