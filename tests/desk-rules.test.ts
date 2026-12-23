import { describe, expect, it } from "vitest";
import { DESK_RULES, DESK_RULES_SOURCE, loadDeskRules, NEUTRAL_DESK_RULES, parseDeskRules } from "@/lib/desk-rules";
import { judgeTheme } from "@/lib/modality";
import { themeBySlug } from "@/lib/catalogue";
import { TEST_DESK_RULES } from "./fixtures/desk-rules.test-values";

// lib/desk-rules.ts: GSR's desk values are private and arrive in GSR_DESK_RULES; without it the app runs neutral defaults.

describe("desk rules loading", () => {
  it("runs the suite on the made-up test rules, loaded the same way a deployment loads the private ones", () => {
    expect(DESK_RULES_SOURCE).toBe("private");
    expect(DESK_RULES).toEqual(TEST_DESK_RULES);
  });

  it("uses the neutral defaults when GSR_DESK_RULES is missing or empty", () => {
    expect(loadDeskRules({})).toEqual({ rules: NEUTRAL_DESK_RULES, source: "neutral" });
    expect(loadDeskRules({ GSR_DESK_RULES: "  " }).source).toBe("neutral");
  });

  it("reads plain JSON and base64 JSON", () => {
    const json = JSON.stringify(TEST_DESK_RULES);
    expect(parseDeskRules(json)).toEqual(TEST_DESK_RULES);
    expect(parseDeskRules(`base64:${Buffer.from(json).toString("base64")}`)).toEqual(TEST_DESK_RULES);
  });

  it("refuses a value with a missing or wrong field, naming the field and never the value", () => {
    const broken = { ...TEST_DESK_RULES, modality: { ...TEST_DESK_RULES.modality, refusalConfidence: "high" } };
    expect(() => parseDeskRules(JSON.stringify(broken))).toThrow("modality.refusalConfidence must be a number");
    expect(() => parseDeskRules("{not json")).toThrow("not valid JSON");
    const { duplicates: _dropped, ...noDuplicates } = TEST_DESK_RULES;
    expect(() => parseDeskRules(JSON.stringify(noDuplicates))).toThrow("duplicates");
  });

  it("falls back to neutral at run time on a bad value, without printing it", () => {
    const errors: string[] = [];
    const original = console.error;
    console.error = (message: string) => errors.push(message);
    try {
      expect(loadDeskRules({ GSR_DESK_RULES: '{"version":"secret-value"}' }).source).toBe("neutral");
    } finally {
      console.error = original;
    }
    expect(errors.join(" ")).not.toContain("secret-value");
  });

  it("neutral defaults never let an anti-fraud check refuse on its own", () => {
    const { modality } = NEUTRAL_DESK_RULES;
    expect(modality.offWaterDeskOnly && modality.completeWaveDeskOnly).toBe(true);
    expect(modality.sceneChangeDeskOnly).toBe(false);
    const theme = themeBySlug("pool-tube")!;
    const reading = {
      setting: "pool",
      stance: "frontside",
      tube: "no",
      aerial: "no",
      size: "medium",
      paddleIn: "yes",
      confidence: 1,
      sceneChange: "yes",
      offWater: "yes",
      stillRiding: "yes",
    } as const;
    expect(judgeTheme(theme, { ...reading, offWater: "no" }, modality).outcome).toBe("refused");
    expect(judgeTheme(theme, { ...reading, sceneChange: "no" }, modality).outcome).toBe("uncertain");
    expect(judgeTheme(theme, { ...reading, tube: "yes", offWater: "no", sceneChange: "no", stillRiding: "no" }, modality).outcome).not.toBe("refused");
  });

  it("the same scene-change reading is refused or sent to the desk by the rules, not by the code", () => {
    const theme = themeBySlug("pool-tube")!;
    const reading = {
      setting: "pool",
      stance: "frontside",
      tube: "no",
      aerial: "no",
      size: "medium",
      paddleIn: "yes",
      confidence: 0.99,
      sceneChange: "yes",
    } as const;
    expect(judgeTheme(theme, reading, { ...TEST_DESK_RULES.modality, sceneChangeDeskOnly: false }).outcome).toBe("refused");
    expect(judgeTheme(theme, reading, { ...TEST_DESK_RULES.modality, sceneChangeDeskOnly: true }).outcome).toBe("refused");
    expect(judgeTheme(theme, { ...reading, confidence: 0.5 }, { ...TEST_DESK_RULES.modality, sceneChangeDeskOnly: true }).outcome).toBe("uncertain");
  });
});

describe("build step scripts/desk-rules-check.mjs", () => {
  it("checks the same fields lib/desk-rules.ts reads", async () => {
    const { DESK_RULES_FIELDS } = await import("../scripts/desk-rules-check.mjs");
    const flat = (node: object, prefix = ""): string[] =>
      Object.entries(node).flatMap(([key, item]) =>
        item && typeof item === "object" ? flat(item, `${prefix}${key}.`) : [`${prefix}${key}`],
      );
    expect(Object.keys(DESK_RULES_FIELDS).sort()).toEqual(flat(NEUTRAL_DESK_RULES).sort());
  });

  it("reports the source and a fingerprint, never the values, and fails on a bad value", async () => {
    const { checkDeskRules } = await import("../scripts/desk-rules-check.mjs");
    expect(checkDeskRules(undefined)).toEqual({ source: "neutral", version: "neutral", fingerprint: null });
    const result = checkDeskRules(JSON.stringify(TEST_DESK_RULES));
    expect(result).toMatchObject({ source: "private", version: "test" });
    expect(result.fingerprint).toMatch(/^[0-9a-f]{12}$/);
    expect(() => checkDeskRules('{"version":"x"}')).toThrow("vision.prompt must be a string");
  });
});
