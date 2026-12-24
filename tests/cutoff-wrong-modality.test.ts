import { describe, expect, it } from "vitest";
import { CUT_OFF_ALERT, OCEAN_NOT_IN_POOL_RIDE, judgeModality, stanceRefusal, type WaveObservation } from "@/lib/modality";
import { decideSubmission } from "@/lib/submission-check";
import { themeBySlug } from "@/lib/catalogue";
import { SURE_AT, UNDER_CLEAR } from "./fixtures/desk-rules.test-values";

function seen(partial: Partial<WaveObservation> = {}): WaveObservation {
  return {
    setting: "ocean",
    stance: "frontside",
    tube: "no",
    aerial: "no",
    size: "medium",
    paddleIn: "yes",
    confidence: SURE_AT,
    stillRiding: "no",
    startsMidRide: "no",
    ...partial,
  };
}

const hashes = ["0123456789abcdef"];

const submit = (
  themeSlug: string,
  observation: WaveObservation,
  extra: { submitDespiteCutoff?: boolean; locale?: "en" | "pt" } = {},
) =>
  decideSubmission({
    attested: true,
    themeSlug,
    videoUrl: null,
    contentSha256: "cutoff-wrong-modality",
    frameHashes: hashes,
    readable: true,
    known: [],
    observation,
    visionConfigured: true,
    locale: extra.locale,
    submitDespiteCutoff: extra.submitDespiteCutoff,
  });

describe("cut-off alert with a wrong modality", () => {
  it("still refuses a clear ocean wave in Pool Frontside Lines when the clip is not cut off", () => {
    expect(judgeModality("pool-frontside-lines", seen()).outcome).toBe("refused");
    expect(submit("pool-frontside-lines", seen())).toEqual({
      ok: false,
      error: OCEAN_NOT_IN_POOL_RIDE.en,
    });
  });

  it("shows the cut-off alert together with a clear ocean-in-pool miss, then still refuses after Submit anyway", () => {
    const observation = seen({ stillRiding: "yes" });
    expect(judgeModality("pool-frontside-lines", observation)).toMatchObject({
      outcome: "cutoff",
      refusal: { note: OCEAN_NOT_IN_POOL_RIDE.en },
    });
    expect(submit("pool-frontside-lines", observation)).toEqual({
      ok: false,
      cutOff: true,
      error: `${CUT_OFF_ALERT.en}\n${OCEAN_NOT_IN_POOL_RIDE.en}`,
    });
    expect(submit("pool-frontside-lines", observation, { locale: "pt" })).toEqual({
      ok: false,
      cutOff: true,
      error: `${CUT_OFF_ALERT.pt}\n${OCEAN_NOT_IN_POOL_RIDE.pt}`,
    });
    expect(submit("pool-frontside-lines", observation, { submitDespiteCutoff: true })).toEqual({
      ok: false,
      error: OCEAN_NOT_IN_POOL_RIDE.en,
    });
    expect(submit("pool-frontside-lines", observation, { submitDespiteCutoff: true, locale: "pt" })).toEqual({
      ok: false,
      error: OCEAN_NOT_IN_POOL_RIDE.pt,
    });
  });

  it("shows the cut-off alert together with a clear stance miss, then still refuses after Submit anyway", () => {
    const theme = themeBySlug("pool-frontside-lines")!;
    const observation = seen({ setting: "pool", stance: "backside", startsMidRide: "yes" });
    const refusal = stanceRefusal(theme, "backside");
    expect(submit("pool-frontside-lines", observation)).toEqual({
      ok: false,
      cutOff: true,
      error: `${CUT_OFF_ALERT.en}\n${refusal.en}`,
      goTo: refusal.goTo,
    });
    expect(submit("pool-frontside-lines", observation, { submitDespiteCutoff: true })).toEqual({
      ok: false,
      error: refusal.en,
      goTo: refusal.goTo,
    });
  });

  it("keeps a cut-off wave the surfer submitted anyway on hold when the title reading is not a clear miss", () => {
    const fit = seen({ setting: "pool", tube: "yes", stillRiding: "yes" });
    expect(submit("pool-frontside-lines", fit)).toMatchObject({ ok: false, cutOff: true, error: CUT_OFF_ALERT.en });
    expect(submit("pool-frontside-lines", fit, { submitDespiteCutoff: true })).toMatchObject({
      ok: true,
      reviewStatus: "PENDING_REVIEW",
      modalityNote: "surfer submitted despite cut-off alert",
    });
  });

  it("keeps a doubtful reading accepted for desk review after Submit anyway, even with a cut-off alert", () => {
    const doubtful = seen({ setting: "unknown", stillRiding: "yes", confidence: UNDER_CLEAR });
    expect(submit("pool-frontside-lines", doubtful)).toMatchObject({ ok: false, cutOff: true, error: CUT_OFF_ALERT.en });
    expect(submit("pool-frontside-lines", doubtful, { submitDespiteCutoff: true })).toMatchObject({
      ok: true,
      reviewStatus: "PENDING_REVIEW",
      modalityNote: "surfer submitted despite cut-off alert",
    });
  });
});
