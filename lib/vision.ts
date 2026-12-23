import { gateway, generateText } from "ai";
import { DESK_RULES } from "@/lib/desk-rules";
import { pickEvenly } from "@/lib/video-frames";
import type {
  WaveAnswer,
  WaveDirection,
  WaveObservation,
  WaveSetting,
  WaveSize,
  WaveStance,
  WaveStanceFoot,
} from "@/lib/modality";

export type VisionFrame = { mimeType: "image/jpeg"; bytes: Uint8Array };

export type VisionProfile = {
  sex: "M" | "W";
  category: string;
  ageYears: number | null;
};

export type ClassifyInput = {
  frames: readonly VisionFrame[];
  references?: readonly VisionFrame[];
  profile?: VisionProfile;
};

export interface WaveVision {
  readonly name: string;
  readonly model?: string;
  classify(frames: readonly VisionFrame[], extra?: Omit<ClassifyInput, "frames">): Promise<WaveObservation | null>;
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
/** Stills sent per clip. pickEvenly always keeps the first and the last, so the start and the end of the clip are always seen. 40 keeps about one still every 1.5 s on a 60 s clip. */
export const VISION_FRAME_COUNT = 40;
/** Room for the JSON reply. 300 once came back cut off (Kai 08/12 15:09); raised again when direction was added. */
export const VISION_MAX_OUTPUT_TOKENS = 1000;

/**
 * Under-18 surfers get the same technical vision check as every other athlete
 * (Bruno, 2026-12-19). Kept so older callers compile; always false.
 */
export function externalVisionBlocked(_input: {
  birthIso: string;
  todayIso: string;
  signedUpMinor: boolean;
}): boolean {
  return false;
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
const FEET = new Set<WaveStanceFoot>(["regular", "goofy", "unknown"]);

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
    startsMidRide: asChoice(record.startsMidRide, ANSWERS, "unknown"),
    direction: asChoice(record.direction, DIRECTIONS, "unknown"),
    offWater: asChoice(record.offWater, ANSWERS, "unknown"),
    sceneChange: asChoice(record.sceneChange, ANSWERS, "unknown"),
    stanceFoot: asChoice(record.stanceFoot, FEET, "unknown"),
    referenceStance: asChoice(record.referenceStance, ANSWERS, "unknown"),
    referenceBuild: asChoice(record.referenceBuild, ANSWERS, "unknown"),
    profileFit: asChoice(record.profileFit, ANSWERS, "unknown"),
    confidence: Math.min(1, Math.max(0, confidence)),
  };
}

const REQUIRED_PROMPT_FIELDS =
  '"startsMidRide":"yes"|"no"|"unknown","stanceFoot":"regular"|"goofy"|"unknown","referenceStance":"yes"|"no"|"unknown","referenceBuild":"yes"|"no"|"unknown","profileFit":"yes"|"no"|"unknown"';

/** A tube is a barrel the surfer enters. Spray or a steep open face is not a tube. */
export const TUBE_READING =
  "tube is yes only when the wave pitches over the surfer and the surfer is inside the barrel. Spray, whitewater, or a steep open face is not a tube. If the surfer never enters a tube, tube is no.";

/** Private prompts that predate Pacote 3 still receive the new reply fields, without publishing desk criteria. */
export function visionPrompt(base = PROMPT): string {
  const withFields = base.includes("startsMidRide")
    ? base
    : `${base}\nAlso include ${REQUIRED_PROMPT_FIELDS}. startsMidRide is yes when the first still already shows the surfer riding. When reference stills labeled "reference: previous waves of this profile" are present, flag only a glaring mismatch.`;
  return withFields.includes(TUBE_READING) ? withFields : `${withFields}\n${TUBE_READING}`;
}

function provider(
  name: string,
  classify: (input: ClassifyInput) => Promise<WaveObservation | null>,
  model?: string,
): WaveVision {
  return {
    name,
    model,
    async classify(frames, extra) {
      const picked = pickEvenly(frames, VISION_FRAME_COUNT).filter((frame) => frame.bytes.byteLength > 80);
      if (picked.length === 0) return null;
      try {
        return await classify({ frames: picked, references: extra?.references, profile: extra?.profile });
      } catch {
        return null;
      }
    },
  };
}

function profileLine(profile: VisionProfile | undefined): string | null {
  if (!profile) return null;
  const division = profile.sex === "W" ? "women" : "men";
  const age = profile.ageYears == null ? "unknown age" : `age ${profile.ageYears}`;
  return `Profile of this surfer: ${division}, division ${profile.category}, ${age}.`;
}

/** Sends stills through the AI SDK gateway. Throws on auth or request failure; callers treat that as pending review. */
export async function classifyGateway(
  frames: readonly VisionFrame[],
  extra?: Omit<ClassifyInput, "frames">,
): Promise<WaveObservation | null> {
  const references = (extra?.references ?? []).filter((frame) => frame.bytes.byteLength > 80).slice(0, 2);
  const profile = profileLine(extra?.profile);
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
          { type: "text", text: visionPrompt() },
          ...(profile ? [{ type: "text" as const, text: profile }] : []),
          ...references.flatMap((frame, index) => [
            {
              type: "text" as const,
              text: `reference: previous waves of this profile (${index + 1} of ${references.length}):`,
            },
            { type: "file" as const, data: frame.bytes, mediaType: frame.mimeType },
          ]),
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
    async (input) => {
      try {
        return await classifyGateway(input.frames, { references: input.references, profile: input.profile });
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
