import type { DeskRules } from "@/lib/desk-rules";

/**
 * Made-up desk rules for the test suite (tests/setup-desk-rules.ts loads them through GSR_DESK_RULES).
 * They are NOT the values GSR runs with: those live in a private repository (lib/desk-rules.ts).
 * Tests read the thresholds from here instead of writing numbers, so the engine is tested on its own.
 */
export const TEST_DESK_RULES: DeskRules = {
  version: "test",
  vision: {
    prompt: `TEST PROMPT. Reply with JSON only, using these fields:
{"setting":"ocean"|"pool"|"unknown","stance":"frontside"|"backside"|"unknown","tube":"yes"|"no"|"unknown","aerial":"yes"|"no"|"unknown","size":"small"|"medium"|"large"|"unknown","paddleIn":"yes"|"no"|"unknown","overlay":"yes"|"no"|"unknown","stillRiding":"yes"|"no"|"unknown","startsMidRide":"yes"|"no"|"unknown","direction":"left"|"right"|"unknown","offWater":"yes"|"no"|"unknown","sceneChange":"yes"|"no"|"unknown","stanceFoot":"regular"|"goofy"|"unknown","referenceStance":"yes"|"no"|"unknown","referenceBuild":"yes"|"no"|"unknown","profileFit":"yes"|"no"|"unknown","confidence":0}`,
  },
  modality: {
    refusalConfidence: 0.85,
    sureConfidence: 0.75,
    poolRefusalConfidence: 0.85,
    cutOffConfidence: 0.85,
    completeWaveDeskOnly: true,
    offWaterDeskOnly: true,
    sceneChangeDeskOnly: false,
  },
  duplicates: {
    nearDistance: 11,
    nearMinMatches: 4,
    matchStrongDistance: 5,
    matchStrongFrames: 4,
    matchWeakDistance: 8,
    matchWeakFrames: 5,
  },
};

/** The lowest confidence that refuses, and one just under it, in the test rules. */
export const SURE_AT = TEST_DESK_RULES.modality.refusalConfidence;
export const JUST_UNDER = Math.round((SURE_AT - 0.01) * 100) / 100;
/** Under the "sure" bar: never cleared, the desk looks. */
export const UNDER_CLEAR = Math.round((TEST_DESK_RULES.modality.sureConfidence - 0.01) * 100) / 100;
