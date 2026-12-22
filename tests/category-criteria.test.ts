import { beforeEach, describe, expect, it, vi } from "vitest";

const generateTextMock = vi.hoisted(() => vi.fn());
vi.mock("ai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("ai")>();
  return { ...actual, generateText: generateTextMock };
});
import { THEMES, themeBySlug, type ThemeDefinition } from "@/lib/catalogue";
import { parseObservation, waveVisionFromEnv } from "@/lib/vision";
import {
  directionRefusal,
  judgeModality,
  judgeTheme,
  refusalGoTo,
  SAME_TITLE,
  stanceRefusal,
  tooSmallRefusal,
  type WaveObservation,
} from "@/lib/modality";
import { decideSubmission } from "@/lib/submission-check";
import { SURE_AT, JUST_UNDER } from "./fixtures/desk-rules.test-values";

// Kai, 08/12 15:12: each title declares its criteria in lib/catalogue.ts. Only declared criteria are checked.
// Every refusal needs a sure reading. Anything else, or an error, goes to the desk and never blocks.

function seen(partial: Partial<WaveObservation>): WaveObservation {
  return {
    setting: "ocean",
    stance: "unknown",
    tube: "yes",
    aerial: "yes",
    size: "large",
    paddleIn: "yes",
    confidence: 0.9,
    stillRiding: "no",
    direction: "unknown",
    ...partial,
  };
}

const submit = (themeSlug: string, observation: WaveObservation | null, locale: "en" | "pt" = "en") =>
  decideSubmission({
    attested: true,
    themeSlug,
    videoUrl: null,
    contentSha256: "criteria-test",
    frameHashes: ["0123456789abcdef"],
    readable: true,
    known: [],
    observation,
    visionConfigured: true,
    locale,
  });

const desk = { ok: true, reviewStatus: "PENDING_REVIEW" };

describe("each title declares its criteria in the catalogue", () => {
  it("declares setting and complete ride for all seven titles", () => {
    expect(THEMES).toHaveLength(17);
    for (const theme of THEMES) {
      expect(theme.criteria.completeRide, theme.slug).toBe(true);
      expect(theme.criteria.setting, theme.slug).toBe(theme.poolOnly ? "pool" : "ocean");
    }
  });

  it("declares size for Biggest Paddle-In and Best Small-Wave, stance only for Frontside/Backside, and no title declares a direction", () => {
    const withSize = THEMES.filter((t) => t.criteria.minSize || t.criteria.maxSize).map((t) => t.slug);
    const withStance = THEMES.filter((t) => t.criteria.stance).map((t) => `${t.slug}:${t.criteria.stance}`);
    const withDirection = THEMES.filter((t) => t.criteria.direction).map((t) => t.slug);
    expect(withSize).toEqual(["big-frontside-lines", "big-backside-lines", "overhead-beach-break", "small-beach-break", "big-wave-paddle-in", "big-wave-tow-in"]);
    expect(withStance).toEqual(["frontside-lines:frontside", "big-frontside-lines:frontside", "backside-lines:backside", "big-backside-lines:backside", "pool-frontside-lines:frontside", "pool-backside-lines:backside"]);
    expect(withDirection).toEqual([]);
  });
});

describe("size criterion: a small wave can't enter Biggest Paddle-In", () => {
  it("refuses a small reading when sure with the reason in EN and PT and a Best Small-Wave resubmit", () => {
    for (const confidence of [SURE_AT, 0.95]) {
      const decision = submit("big-wave-paddle-in", seen({ size: "small", confidence }));
      expect(decision, String(confidence)).toMatchObject({ ok: false, goTo: "small-beach-break" });
    }
    const en = submit("big-wave-paddle-in", seen({ size: "small" }));
    const pt = submit("big-wave-paddle-in", seen({ size: "small" }), "pt");
    expect(en).toMatchObject({ error: expect.stringContaining("small wave") });
    expect(pt).toMatchObject({ error: expect.stringContaining("onda pequena") });
    expect(refusalGoTo((en as { error: string }).error)).toBe("small-beach-break");
    expect(refusalGoTo((pt as { error: string }).error)).toBe("small-beach-break");
  });

  it("sends a small reading below the refusal confidence, an unknown size, and a medium or large wave to the desk or in", () => {
    expect(submit("big-wave-paddle-in", seen({ size: "small", confidence: JUST_UNDER }))).toMatchObject(desk);
    expect(submit("big-wave-paddle-in", seen({ size: "unknown", confidence: 0.95 }))).toMatchObject(desk);
    expect(submit("big-wave-paddle-in", seen({ size: "medium" }))).toMatchObject(desk);
    expect(submit("big-wave-paddle-in", seen({ size: "large" }))).toMatchObject({ ok: true, reviewStatus: "CLEAR" });
  });

  it("does not check size in a title that does not declare it", () => {
    expect(submit("tube", seen({ size: "small" }))).toMatchObject({ ok: true, reviewStatus: "CLEAR" });
    expect(submit("pool-tube", seen({ setting: "pool", size: "small" }))).toMatchObject({ ok: true, reviewStatus: "CLEAR" });
  });
});

describe("direction criterion: left/right, only where a title declares it", () => {
  const leftOnly: ThemeDefinition = { ...themeBySlug("pool-tube")!, slug: "pool-tube", criteria: { setting: "pool", completeRide: true, direction: "left" } };
  const seenPool = (partial: Partial<WaveObservation>) => seen({ setting: "pool", ...partial });

  it("refuses the other direction when sure, naming both directions in EN and PT", () => {
    const decision = judgeTheme(leftOnly, seenPool({ direction: "right", confidence: 0.85 }));
    expect(decision).toMatchObject({ outcome: "refused", goTo: SAME_TITLE });
    expect((decision as { note: string }).note).toBe("This wave goes to the right, and Pool Tube takes waves going to the left only.");
    expect((decision as { notePt: string }).notePt).toBe("Esta onda vai para a direita, e Tubo de Piscina só aceita ondas para a esquerda.");
    expect(refusalGoTo(directionRefusal(leftOnly, "right").en)).toBe(SAME_TITLE);
    expect(refusalGoTo(directionRefusal(leftOnly, "right").pt)).toBe(SAME_TITLE);
  });

  it("accepts the declared direction, and sends unknown or a reading below the refusal confidence to the desk", () => {
    expect(judgeTheme(leftOnly, seenPool({ direction: "left" })).outcome).toBe("fit");
    expect(judgeTheme(leftOnly, seenPool({ direction: "unknown" })).outcome).toBe("fit");
    expect(judgeTheme(leftOnly, seenPool({ direction: "right", confidence: JUST_UNDER })).outcome).not.toBe("refused");
    expect(judgeTheme(leftOnly, seenPool({ direction: "right", confidence: 0.5 })).outcome).toBe("uncertain");
  });

  it("is not checked in any real title, since none declares a direction", () => {
    for (const theme of THEMES) {
      const setting = theme.criteria.setting;
      const decision = judgeModality(theme.slug, seen({ setting, direction: "right", stance: "unknown", size: "medium" }));
      expect(decision.outcome, theme.slug).not.toBe("refused");
    }
  });
});

describe("stance criterion: frontside / backside", () => {
  it("refuses a backside ride in Frontside Lines when sure with a Backside Lines resubmit, EN and PT", () => {
    const en = submit("frontside-lines", seen({ stance: "backside" }));
    const pt = submit("frontside-lines", seen({ stance: "backside" }), "pt");
    expect(en).toMatchObject({ ok: false, goTo: "backside-lines", error: stanceRefusal(themeBySlug("frontside-lines")!, "backside").en });
    expect(pt).toMatchObject({ ok: false, goTo: "backside-lines", error: expect.stringContaining("Linhas de Backside") });
    expect(refusalGoTo((en as { error: string }).error)).toBe("backside-lines");
    expect(refusalGoTo((pt as { error: string }).error)).toBe("backside-lines");
  });

  it("refuses a frontside ride in Backside Lines when sure with a Frontside Lines resubmit", () => {
    expect(submit("backside-lines", seen({ stance: "frontside", confidence: SURE_AT }))).toMatchObject({ ok: false, goTo: "frontside-lines" });
  });

  it("sends the other stance below the refusal confidence, and unknown, to the desk; takes the right stance", () => {
    expect(submit("frontside-lines", seen({ stance: "backside", confidence: JUST_UNDER }))).toMatchObject(desk);
    expect(submit("frontside-lines", seen({ stance: "unknown" }))).toMatchObject(desk);
    expect(submit("backside-lines", seen({ stance: "frontside", confidence: 0.6 }))).toMatchObject(desk);
    expect(submit("frontside-lines", seen({ stance: "frontside" }))).toMatchObject({ ok: true, reviewStatus: "CLEAR" });
    expect(submit("backside-lines", seen({ stance: "backside" }))).toMatchObject({ ok: true, reviewStatus: "CLEAR" });
  });

  it("does not check stance in a title that does not declare it", () => {
    for (const slug of ["tube", "aerial", "small-beach-break"]) {
      expect(submit(slug, seen({ stance: "backside", size: "small" })), slug).toMatchObject({ ok: true });
      expect(submit(slug, seen({ stance: "backside", size: "small" })), slug).not.toMatchObject({ ok: false });
    }
  });
});

describe("one reply carries every criterion, and a bad reply never blocks", () => {
  beforeEach(() => generateTextMock.mockReset());

  it("parses size, direction and stance from the reply", () => {
    expect(
      parseObservation('{"setting":"ocean","stance":"backside","tube":"no","aerial":"no","size":"small","paddleIn":"yes","stillRiding":"no","direction":"left","confidence":0.9}'),
    ).toMatchObject({ stance: "backside", size: "small", direction: "left" });
    expect(parseObservation('{"setting":"ocean","direction":"sideways","confidence":0.9}')).toMatchObject({ direction: "unknown" });
  });

  it("refuses a small wave from a real provider reply in Biggest Paddle-In", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: '{"setting":"ocean","stance":"frontside","tube":"no","aerial":"no","size":"small","paddleIn":"yes","overlay":"no","stillRiding":"no","direction":"right","confidence":0.92}',
    });
    const vision = waveVisionFromEnv({ VERCEL: "1" })!;
    const observation = await vision.classify([{ mimeType: "image/jpeg", bytes: new Uint8Array(200) }]);
    expect(submit("big-wave-paddle-in", observation)).toMatchObject({ ok: false, goTo: "small-beach-break" });
    expect(tooSmallRefusal(themeBySlug("big-wave-paddle-in")!).goTo).toBe("small-beach-break");
  });

  it("sends a cut-off reply and a gateway error to the desk in a size-checked title", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const vision = waveVisionFromEnv({ VERCEL: "1" })!;
    generateTextMock.mockResolvedValueOnce({ text: '{"setting":"ocean","size":"small","direction":"le', finishReason: "length" });
    expect(submit("big-wave-paddle-in", await vision.classify([{ mimeType: "image/jpeg", bytes: new Uint8Array(200) }]))).toMatchObject(desk);
    generateTextMock.mockRejectedValueOnce(new Error("gateway down"));
    expect(submit("frontside-lines", await vision.classify([{ mimeType: "image/jpeg", bytes: new Uint8Array(200) }]))).toMatchObject(desk);
    spy.mockRestore();
  });
});

describe("Best Small-Wave maximum (Kai 08/12 15:37: shoulder height, refuse only clearly overhead)", () => {
  it("refuses a well-overhead (large) wave when sure, EN and PT", () => {
    for (const confidence of [SURE_AT, 0.95]) {
      expect(submit("small-beach-break", seen({ size: "large", confidence })), String(confidence)).toMatchObject({ ok: false });
    }
    const en = submit("small-beach-break", seen({ size: "large" })) as { error: string };
    const pt = submit("small-beach-break", seen({ size: "large" }), "pt") as { error: string };
    expect(en.error).toContain("big wave");
    expect(pt.error).toContain("onda grande");
  });

  it("sends anything in between (medium) to the desk, and takes a small wave", () => {
    expect(submit("small-beach-break", seen({ size: "medium" }))).toMatchObject({ ok: true, reviewStatus: "PENDING_REVIEW" });
    expect(submit("small-beach-break", seen({ size: "large", confidence: JUST_UNDER }))).toMatchObject({ ok: true, reviewStatus: "PENDING_REVIEW" });
    expect(submit("small-beach-break", seen({ size: "unknown" }))).toMatchObject({ ok: true, reviewStatus: "PENDING_REVIEW" });
    expect(submit("small-beach-break", seen({ size: "small" }))).toMatchObject({ ok: true, reviewStatus: "CLEAR" });
  });
});
