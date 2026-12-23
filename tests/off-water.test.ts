import { beforeEach, describe, expect, it, vi } from "vitest";

const generateTextMock = vi.hoisted(() => vi.fn());
vi.mock("ai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("ai")>();
  return { ...actual, generateText: generateTextMock };
});
import { parseObservation, waveVisionFromEnv } from "@/lib/vision";
import { OFF_WATER, OFF_WATER_DESK_ONLY, refusalGoTo, SAME_TITLE, type WaveObservation } from "@/lib/modality";
import { decideSubmission } from "@/lib/submission-check";
import { UPLOAD_RULES } from "@/lib/constitution";
import { SURE_AT, JUST_UNDER } from "./fixtures/desk-rules.test-values";
import { DESK_RULES } from "@/lib/desk-rules";

// Bruno, 08/12 t692u; Kai 15:46. Footage out of the water is refused when sure.
// Other surfers in the frame (paddling, lineup, a burn) are never a reason to refuse or flag.

function seen(partial: Partial<WaveObservation>): WaveObservation {
  return {
    setting: "pool",
    stance: "frontside",
    tube: "yes",
    aerial: "no",
    size: "medium",
    paddleIn: "yes",
    confidence: 0.9,
    stillRiding: "no",
    direction: "unknown",
    offWater: "no",
    ...partial,
  };
}

const submit = (observation: WaveObservation | null, locale: "en" | "pt" = "en", themeSlug = "pool-tube") =>
  decideSubmission({
    attested: true,
    themeSlug,
    videoUrl: null,
    contentSha256: "off-water-test",
    frameHashes: ["0123456789abcdef"],
    readable: true,
    known: [],
    observation,
    visionConfigured: true,
    locale,
  });

const desk = { ok: true, reviewStatus: "PENDING_REVIEW" };

describe("offWater criterion", () => {
  it("is desk-only in these rules", () => {
    expect(OFF_WATER_DESK_ONLY).toBe(true);
  });

  it("desk-only: footage out of the water when sure goes to the desk, not refused; the refusal text is ready for when it is switched on", () => {
    for (const confidence of [SURE_AT, 0.95]) {
      expect(submit(seen({ offWater: "yes", confidence })), String(confidence)).toMatchObject(desk);
    }
    expect(OFF_WATER.en).toBe("Your video has footage out of the water. Edit it to the ride only and resubmit.");
    expect(OFF_WATER.pt).toBe("Seu vídeo tem cenas fora da água. Edite só a onda e reenvie.");
    expect(refusalGoTo(OFF_WATER.en)).toBe(SAME_TITLE);
    expect(refusalGoTo(OFF_WATER.pt)).toBe(SAME_TITLE);
  });

  it("sends an off-water reading below the refusal confidence to the desk, never refused", () => {
    for (const confidence of [JUST_UNDER, 0.5]) {
      expect(submit(seen({ offWater: "yes", confidence })), String(confidence)).toMatchObject(desk);
    }
  });

  it("accepts a clip with no footage out of the water, and an unknown reading, as today", () => {
    expect(submit(seen({ offWater: "no" }))).toMatchObject({ ok: true, reviewStatus: "CLEAR" });
    expect(submit(seen({ offWater: "unknown" }))).toMatchObject({ ok: true, reviewStatus: "CLEAR" });
    const old = seen({});
    delete old.offWater;
    expect(submit(old)).toMatchObject({ ok: true, reviewStatus: "CLEAR" });
  });
});

describe("crowded lineup / second surfer (burn) must pass", () => {
  beforeEach(() => generateTextMock.mockReset());

  it("sends the prompt from the desk rules, which asks for offWater (the wording itself is private: lib/desk-rules.ts)", async () => {
    generateTextMock.mockResolvedValueOnce({ text: "{}" });
    const vision = waveVisionFromEnv({ VERCEL: "1" })!;
    await vision.classify([{ mimeType: "image/jpeg", bytes: new Uint8Array(200) }]);
    const prompt = generateTextMock.mock.calls[0]![0].messages[0].content[0].text as string;
    expect(prompt.startsWith(DESK_RULES.vision.prompt)).toBe(true);
    expect(prompt).toContain("offWater");
    expect(prompt).toContain("inside the barrel");
  });

  it("measured full takes C0014, C0010, C0015 (another surfer paddling in frame) read offWater=no and pass", () => {
    for (const clip of ["C0014-full", "C0010-full", "C0015-full"]) {
      expect(submit(seen({ offWater: "no", confidence: 1, stillRiding: "no" })), clip).toMatchObject({ ok: true, reviewStatus: "CLEAR" });
    }
  });

  it("a bystander on the pool edge read offWater=yes: desk-only, so it goes to the desk, not refused", () => {
    expect(submit(seen({ offWater: "yes", confidence: 0.9 }))).toMatchObject(desk);
  });

  it("a crowded clip read offWater=no (other surfers paddling or a burn) passes", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: '{"setting":"pool","stance":"frontside","tube":"yes","aerial":"yes","size":"medium","paddleIn":"yes","overlay":"no","stillRiding":"no","direction":"right","offWater":"no","confidence":0.9}',
    });
    const vision = waveVisionFromEnv({ VERCEL: "1" })!;
    const observation = await vision.classify([{ mimeType: "image/jpeg", bytes: new Uint8Array(200) }]);
    expect(observation).toMatchObject({ offWater: "no" });
    expect(submit(observation)).toMatchObject({ ok: true, reviewStatus: "CLEAR" });
  });

  it("an unparsable reply or a gateway error goes to the desk", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const vision = waveVisionFromEnv({ VERCEL: "1" })!;
    generateTextMock.mockResolvedValueOnce({ text: '{"setting":"pool","offWater":"ye', finishReason: "length" });
    expect(submit(await vision.classify([{ mimeType: "image/jpeg", bytes: new Uint8Array(200) }]))).toMatchObject(desk);
    generateTextMock.mockRejectedValueOnce(new Error("gateway down"));
    expect(submit(await vision.classify([{ mimeType: "image/jpeg", bytes: new Uint8Array(200) }]))).toMatchObject(desk);
    spy.mockRestore();
  });

  it("parses offWater and defaults a missing or odd value to unknown", () => {
    expect(parseObservation('{"setting":"pool","offWater":"yes","confidence":0.9}')).toMatchObject({ offWater: "yes" });
    expect(parseObservation('{"setting":"pool","offWater":"maybe","confidence":0.9}')).toMatchObject({ offWater: "unknown" });
    expect(parseObservation('{"setting":"pool","confidence":0.9}')).toMatchObject({ offWater: "unknown" });
  });
});

describe("Bruno's two upload rules are written in the Constitution constants, EN and PT", () => {
  it("states water-only and bystanders", () => {
    expect(UPLOAD_RULES.waterOnly.en).toContain("Only action in the water");
    expect(UPLOAD_RULES.waterOnly.pt).toContain("Só ação dentro da água");
    expect(UPLOAD_RULES.bystanders.pt).toContain("Desde que haja ação, os coadjuvantes são irrelevantes");
    expect(UPLOAD_RULES.bystanders.en).toContain("As long as there is action, bystanders are irrelevant");
  });
});
