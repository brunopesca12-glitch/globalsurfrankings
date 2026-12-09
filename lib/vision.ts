import { gateway, generateText } from "ai";
import { ageBand, completedYears } from "@/lib/age";
import { DESK_RULES } from "@/lib/desk-rules";
import { pickEvenly } from "@/lib/video-frames";
import type { WaveAnswer, WaveDirection, WaveObservation, WaveSetting, WaveSize, WaveStance } from "@/lib/modality";

export type VisionFrame = { mimeType: "image/jpeg"; bytes: Uint8Array };

export interface WaveVision {
  readonly name: string;
  readonly model?: string;
  classify(frames: readonly VisionFrame[]): Promise<WaveObservation | null>;
}

/**
 * Vision leaves this server only through the Vercel AI Gateway.
 * Gemini 3.8 Flash may run on Google Vertex AI (`vertex`) or Google (`google`).
 * `only` is those two slugs, so the Gateway cannot fall back to another provider.
 * google/gemini-2.5-flash leaves the Gateway catalogue on 1 December 2026.
 */
/** The one vision model. Kai 08/12 14:02: free-tier model (google/gemini-3.8-flash is not on the free tier → 403). */
export const VISION_MODEL = "google/gemini-2.5-flash";

export const VISION_GATEWAY = {
  model: VISION_MODEL,
  only: ["vertex", "google"],
} as const;

export const DEFAULT_GATEWAY_MODEL = VISION_GATEWAY.model;

export function gatewayModelFromEnv(_env?: { [key: string]: string | undefined }): string {
  return VISION_GATEWAY.model;
}

/**
 * Gateway routing for one vision call.
 * `only` is Google Vertex AI and Google. Zero data retention and no prompt
 * training are the documented gateway filters:
 * https://vercel.com/docs/ai-gateway/security-and-compliance/zdr
 * and https://vercel.com/docs/ai-gateway/security-and-compliance/disallow-prompt-training
 * The ZDR provider table names Google Vertex AI. It does not name the `google` slug.
 * If neither provider can meet both filters, the Gateway fails the call.
 */
export function visionGatewayOptions(): {
  gateway: {
    only: readonly ["vertex", "google"];
    zeroDataRetention: true;
    disallowPromptTraining: true;
  };
} {
  return {
    gateway: {
      only: ["vertex", "google"],
      zeroDataRetention: true,
      disallowPromptTraining: true,
    },
  };
}

export const VISION_GATEWAY_MAX_RETRIES = 1;
/** Stills sent per clip. pickEvenly always keeps the first and the last, so the start and the end of the clip are always seen. */
export const VISION_FRAME_COUNT = 16;
/** Room for the JSON reply. 300 once came back cut off (Kai 08/12 15:09); raised again when direction was added. */
export const VISION_MAX_OUTPUT_TOKENS = 1000;

/** A minor account, or any sign the person is under 18, never leaves this server for vision. */
export function externalVisionBlocked(input: {
  birthIso: string;
  todayIso: string;
  signedUpMinor: boolean;
}): boolean {
  if (input.signedUpMinor) return true;
  const band = ageBand(input.birthIso, input.todayIso);
  const years = completedYears(input.birthIso, input.todayIso);
  if (band == null || years == null) return true;
  if (band === "under-13" || band === "13-15" || band === "16-17") return true;
  return years < 18;
}

export function gatewayConfigured(env: { [key: string]: string | undefined }): boolean {
  if (env.AI_GATEWAY_API_KEY?.trim() || env.VERCEL_OIDC_TOKEN?.trim()) return true;
  // On Vercel the OIDC token is attached to the request. The SDK reads it when the call runs.
  return env.VERCEL === "1";
}

/**
 * The instructions sent with the stills are a desk anti-fraud rule: they live in the private rules
 * (lib/desk-rules.ts, GSR_DESK_RULES). The reply must use the JSON fields parseObservation reads below.
 */
const PROMPT = DESK_RULES.vision.prompt;

const SETTINGS = new Set<WaveSetting>(["ocean", "pool", "unknown"]);
const STANCES = new Set<WaveStance>(["frontside", "backside", "unknown"]);
const ANSWERS = new Set<WaveAnswer>(["yes", "no", "unknown"]);
const DIRECTIONS = new Set<WaveDirection>(["left", "right", "unknown"]);
const SIZES = new Set<WaveSize>(["small", "medium", "large", "unknown"]);

function asChoice<T extends string>(value: unknown, allowed: Set<T>, fallback: T): T {
  return typeof value === "string" && allowed.has(value as T) ? (value as T) : fallback;
}

export function parseObservation(raw: unknown): WaveObservation | null {
  let value = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    try {
      value = JSON.parse(trimmed) as unknown;
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const confidence = typeof record.confidence === "number" ? record.confidence : Number(record.confidence);
  if (!Number.isFinite(confidence)) return null;
  return {
    setting: asChoice(record.setting, SETTINGS, "unknown"),
    stance: asChoice(record.stance, STANCES, "unknown"),
    tube: asChoice(record.tube, ANSWERS, "unknown"),
    aerial: asChoice(record.aerial, ANSWERS, "unknown"),
    size: asChoice(record.size, SIZES, "unknown"),
    paddleIn: asChoice(record.paddleIn, ANSWERS, "unknown"),
    overlay: asChoice(record.overlay, ANSWERS, "unknown"),
    stillRiding: asChoice(record.stillRiding, ANSWERS, "unknown"),
    direction: asChoice(record.direction, DIRECTIONS, "unknown"),
    offWater: asChoice(record.offWater, ANSWERS, "unknown"),
    sceneChange: asChoice(record.sceneChange, ANSWERS, "unknown"),
    confidence: Math.min(1, Math.max(0, confidence)),
  };
}

function provider(
  name: string,
  classify: (frames: readonly VisionFrame[]) => Promise<WaveObservation | null>,
  model?: string,
): WaveVision {
  return {
    name,
    model,
    async classify(frames) {
      const picked = pickEvenly(frames, VISION_FRAME_COUNT).filter((frame) => frame.bytes.byteLength > 80);
      if (picked.length === 0) return null;
      try {
        return await classify(picked);
      } catch {
        return null;
      }
    },
  };
}

/** Sends stills through the AI SDK gateway. Throws on auth or request failure; callers treat that as pending review. */
export async function classifyGateway(frames: readonly VisionFrame[]): Promise<WaveObservation | null> {
  const result = await generateText({
    model: gateway(VISION_GATEWAY.model),
    providerOptions: visionGatewayOptions(),
    maxRetries: VISION_GATEWAY_MAX_RETRIES,
    temperature: 0,
    maxOutputTokens: VISION_MAX_OUTPUT_TOKENS,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: PROMPT },
          ...frames.flatMap((frame, index) => [
            {
              type: "text" as const,
              text: `Still ${index + 1} of ${frames.length}${index === 0 ? " (start of the clip)" : index === frames.length - 1 ? " (last moment of the clip)" : ""}:`,
            },
            { type: "file" as const, data: frame.bytes, mediaType: frame.mimeType },
          ]),
        ],
      },
    ],
  });
  const parsed = parseObservation(result.text);
  if (!parsed) console.error(`vision gateway unparsable model=${VISION_GATEWAY.model} finish=${result.finishReason ?? "?"} reply=${result.text.replace(/\s+/g, " ").slice(0, 200)}`);
  return parsed;
}

/** The AI Gateway is the only vision provider. Direct provider keys do not send frames. */
export function waveVisionFromEnv(env: { [key: string]: string | undefined }): WaveVision | null {
  if (!gatewayConfigured(env)) return null;
  return provider(
    "Vercel AI Gateway",
    async (frames) => {
      try {
        return await classifyGateway(frames);
      } catch (error) {
        // Why there was no reading: error class, HTTP status and a short message. Never frames, keys or tokens.
        const e = error as { name?: string; statusCode?: number; status?: number; message?: string };
        console.error(
          `vision gateway failed model=${VISION_GATEWAY.model} name=${e?.name ?? "?"} status=${e?.statusCode ?? e?.status ?? "?"} message=${String(e?.message ?? error).replace(/\s+/g, " ").slice(0, 300)}`,
        );
        return null;
      }
    },
    VISION_GATEWAY.model,
  );
}
