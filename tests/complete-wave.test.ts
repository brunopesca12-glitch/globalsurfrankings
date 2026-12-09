import { beforeEach, describe, expect, it, vi } from "vitest";

const generateTextMock = vi.hoisted(() => vi.fn());
vi.mock("ai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("ai")>();
  return { ...actual, generateText: generateTextMock };
});
import { parseObservation, VISION_FRAME_COUNT, VISION_MAX_OUTPUT_TOKENS, waveVisionFromEnv } from "@/lib/vision";
import { COMPLETE_WAVE_DESK_ONLY, CUT_OFF_WAVE, SAME_TITLE, POOL_GOES_IN_POOL_RIDE, refusalGoTo, type WaveObservation } from "@/lib/modality";
import { decideSubmission } from "@/lib/submission-check";
import { SURE_AT, JUST_UNDER, UNDER_CLEAR } from "./fixtures/desk-rules.test-values";

// Bruno, 08/12: the clip must hold the whole ride. Kai, 15:09: refuse only when the surfer is clearly still riding
// in the last frame when sure. Anything else goes to the desk, and the upload is never blocked.

function seen(partial: Partial<WaveObservation>): WaveObservation {
  return {
    setting: "pool",
    stance: "frontside",
    tube: "yes",
    aerial: "no",
    size: "small",
    paddleIn: "yes",
    confidence: 0.9,
    stillRiding: "no",
    ...partial,
  };
}

const submit = (themeSlug: string, observation: WaveObservation | null, locale: "en" | "pt" = "en") =>
  decideSubmission({
    attested: true,
    themeSlug,
    videoUrl: null,
    contentSha256: "complete-wave-test",
    frameHashes: ["0123456789abcdef"],
    readable: true,
    known: [],
    observation,
    visionConfigured: true,
    locale,
  });

const FRAME = { mimeType: "image/jpeg" as const, bytes: new Uint8Array(200) };

describe("complete-wave check", () => {
  it("desk-only (Kai 08/12 15:37): a clip read as still riding in the last frame is flagged for the desk at any confidence, never refused", () => {
    expect(COMPLETE_WAVE_DESK_ONLY).toBe(true);
    for (const confidence of [SURE_AT, 0.9, 1, JUST_UNDER, 0.5]) {
      expect(submit("wave-pool", seen({ stillRiding: "yes", confidence })), String(confidence)).toMatchObject({ ok: true, reviewStatus: "PENDING_REVIEW" });
      expect(submit("wave-pool", seen({ stillRiding: "yes", confidence }), "pt"), String(confidence)).toMatchObject({ ok: true, reviewStatus: "PENDING_REVIEW" });
    }
    expect(CUT_OFF_WAVE.en).toBe("This wave looks cut off before the ride ends. Resubmit the full ride.");
    expect(CUT_OFF_WAVE.pt).toBe("Essa onda parece cortada antes do fim da manobra. Reenvie a onda completa.");
    expect(refusalGoTo(CUT_OFF_WAVE.en)).toBe(SAME_TITLE);
    expect(refusalGoTo(CUT_OFF_WAVE.pt)).toBe(SAME_TITLE);
  });

  it("desk-only: a cut-off ocean wave in an ocean title is flagged for the desk too", () => {
    expect(submit("best-tube", seen({ setting: "ocean", stillRiding: "yes" }))).toMatchObject({ ok: true, reviewStatus: "PENDING_REVIEW" });
  });

  it("sends a still-riding reading below the refusal confidence to the desk, never refused", () => {
    for (const confidence of [JUST_UNDER, UNDER_CLEAR, 0.5, 0.1]) {
      expect(submit("wave-pool", seen({ stillRiding: "yes", confidence })), String(confidence)).toMatchObject({
        ok: true,
        reviewStatus: "PENDING_REVIEW",
      });
    }
  });

  it("accepts a complete ride as today", () => {
    expect(submit("wave-pool", seen({ stillRiding: "no" }))).toMatchObject({ ok: true, reviewStatus: "CLEAR", modalityCheck: "FIT" });
    expect(submit("wave-pool", seen({ stillRiding: "unknown" }))).toMatchObject({ ok: true, reviewStatus: "CLEAR", modalityCheck: "FIT" });
    const old = seen({});
    delete old.stillRiding;
    expect(submit("wave-pool", old)).toMatchObject({ ok: true, reviewStatus: "CLEAR", modalityCheck: "FIT" });
  });

  it("keeps the pool refusal first when both apply", () => {
    expect(submit("best-tube", seen({ setting: "pool", stillRiding: "yes" }))).toEqual({
      ok: false,
      error: POOL_GOES_IN_POOL_RIDE.en,
      goTo: "wave-pool",
    });
  });
});

describe("complete-wave check through the real vision provider", () => {
  beforeEach(() => generateTextMock.mockReset());

  it("reads stillRiding from the reply and sends it to the desk (desk-only)", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: '{"setting":"pool","stance":"frontside","tube":"yes","aerial":"no","size":"small","paddleIn":"yes","overlay":"no","stillRiding":"yes","confidence":0.9}',
    });
    const vision = waveVisionFromEnv({ VERCEL: "1" })!;
    const observation = await vision.classify(Array.from({ length: 6 }, () => FRAME));
    expect(observation).toMatchObject({ stillRiding: "yes", confidence: 0.9 });
    expect(submit("wave-pool", observation)).toMatchObject({ ok: true, reviewStatus: "PENDING_REVIEW" });
  });

  it("sends the start and the last frame, with 1000 output tokens", async () => {
    generateTextMock.mockResolvedValueOnce({ text: "{}" });
    const vision = waveVisionFromEnv({ VERCEL: "1" })!;
    const frames = Array.from({ length: 20 }, (_, i) => ({ mimeType: "image/jpeg" as const, bytes: new Uint8Array(200).fill(i + 1) }));
    await vision.classify(frames);
    const call = generateTextMock.mock.calls[0]![0];
    expect(call.maxOutputTokens).toBe(1000);
    expect(VISION_MAX_OUTPUT_TOKENS).toBe(1000);
    const files = call.messages[0].content.filter((part: { type: string }) => part.type === "file");
    expect(files).toHaveLength(VISION_FRAME_COUNT);
    expect(files[0].data[0]).toBe(1);
    expect(files[files.length - 1].data[0]).toBe(20);
    const labels = call.messages[0].content.filter((part: { type: string }) => part.type === "text").map((part: { text: string }) => part.text);
    expect(labels.some((text: string) => text.includes("start of the clip"))).toBe(true);
    expect(labels.some((text: string) => text.includes("last moment of the clip"))).toBe(true);
    expect(labels[0]).toContain("stillRiding");
  });

  it("sends a cut-off or unparsable reply to the desk, never blocked", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const vision = waveVisionFromEnv({ VERCEL: "1" })!;
    for (const text of [
      '{"setting":"pool","stance":"frontside","tube":"yes","aerial":"no","size":"sm',
      '{"setting":"pool","stillRiding":"yes"',
      "I cannot tell.",
      "",
      '{"setting":"pool","stillRiding":"yes"}',
    ]) {
      generateTextMock.mockResolvedValueOnce({ text, finishReason: "length" });
      const observation = await vision.classify([FRAME]);
      expect(observation, text).toBeNull();
      expect(submit("wave-pool", observation), text).toMatchObject({ ok: true, reviewStatus: "PENDING_REVIEW", modalityCheck: "UNCERTAIN" });
    }
    spy.mockRestore();
  });

  it("sends a gateway error to the desk", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const vision = waveVisionFromEnv({ VERCEL: "1" })!;
    generateTextMock.mockRejectedValueOnce(Object.assign(new Error("gateway down"), { statusCode: 503 }));
    const observation = await vision.classify([FRAME]);
    expect(observation).toBeNull();
    expect(submit("wave-pool", observation)).toMatchObject({ ok: true, reviewStatus: "PENDING_REVIEW" });
    spy.mockRestore();
  });

  it("parses an unknown stillRiding value as unknown", () => {
    expect(parseObservation('{"setting":"pool","stillRiding":"maybe","confidence":0.95}')).toMatchObject({ stillRiding: "unknown" });
  });
});
