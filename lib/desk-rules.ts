/**
 * Desk anti-fraud rules: the vision prompt, the confidence thresholds, which checks refuse on
 * their own, and the picture-match distances for repeated waves.
 *
 * The engine that applies them is open (lib/modality.ts, lib/vision.ts, lib/duplicates.ts,
 * lib/perceptual-hash.ts, lib/wave-match.ts). The values GSR runs with are kept in a private
 * repository and reach a deployment through the GSR_DESK_RULES environment variable (JSON),
 * set on the Vercel project at deploy time. Publishing them would teach how to get past the desk.
 *
 * Without GSR_DESK_RULES the app uses NEUTRAL_DESK_RULES below. They are not GSR's values. They are
 * conservative on purpose: no anti-fraud check refuses on its own, a refusal needs near-certainty,
 * and only very close pictures count as the same wave. Everything else waits for a person at the desk.
 * docs/desk-rules.md explains the shape and how to run your own.
 */

export type DeskRules = {
  version: string;
  vision: {
    /** Instructions sent with the stills. The reply must use the JSON fields lib/vision.ts parseObservation reads. */
    prompt: string;
  };
  modality: {
    /** Every title refusal needs confidence at or above this. */
    refusalConfidence: number;
    /** Below this, a reading is not trusted to clear a wave: it waits for the desk. */
    sureConfidence: number;
    /** A pool reading in an ocean title is refused only at or above this. */
    poolRefusalConfidence: number;
    /** A cut-off (still riding at the end) reading refuses only at or above this. */
    cutOffConfidence: number;
    /** true: the complete-wave check only flags for the desk, never refuses. */
    completeWaveDeskOnly: boolean;
    /** true: the out-of-the-water check only flags for the desk, never refuses. */
    offWaterDeskOnly: boolean;
    /** true: the scene-change check only flags for the desk, never refuses. */
    sceneChangeDeskOnly: boolean;
  };
  duplicates: {
    /** Sampled-hash check: Hamming distance (of 64 bits) at or under which two frames are the same picture. */
    nearDistance: number;
    /** Sampled-hash check: frames that must agree before two clips are the same wave. */
    nearMinMatches: number;
    /** Dense check: a stored frame is found in the upload at or under this distance. */
    matchStrongDistance: number;
    /** Dense check: stored frames found at the strong distance for "the same wave" (refused). */
    matchStrongFrames: number;
    /** Dense check: looser distance for "probably the same wave" (desk, not refused). */
    matchWeakDistance: number;
    matchWeakFrames: number;
  };
};

export const NEUTRAL_DESK_RULES: DeskRules = {
  version: "neutral",
  vision: {
    prompt: `You are looking at stills sampled in time order from one surf video. The first still is the start of the clip and the last still is its final moment.
Reply with JSON only, no markdown, using exactly these fields:
{"setting":"ocean"|"pool"|"unknown","stance":"frontside"|"backside"|"unknown","tube":"yes"|"no"|"unknown","aerial":"yes"|"no"|"unknown","size":"small"|"medium"|"large"|"unknown","paddleIn":"yes"|"no"|"unknown","overlay":"yes"|"no"|"unknown","stillRiding":"yes"|"no"|"unknown","startsMidRide":"yes"|"no"|"unknown","direction":"left"|"right"|"unknown","offWater":"yes"|"no"|"unknown","sceneChange":"yes"|"no"|"unknown","stanceFoot":"regular"|"goofy"|"unknown","referenceStance":"yes"|"no"|"unknown","referenceBuild":"yes"|"no"|"unknown","profileFit":"yes"|"no"|"unknown","confidence":0}
Answer each field from what the stills show. Use unknown whenever you are not sure. confidence is how sure you are of the whole reading, from 0 to 1.
startsMidRide is yes when the first still already shows the surfer standing or riding, with no paddle and no takeoff.
stillRiding is yes when the last still still shows the surfer riding.
When reference stills labeled "reference: previous waves of this profile" are present, compare only glaring mismatches. If there are no reference stills, set referenceStance, referenceBuild, and profileFit to unknown.`,
  },
  modality: {
    refusalConfidence: 0.95,
    sureConfidence: 0.9,
    poolRefusalConfidence: 0.95,
    cutOffConfidence: 0.95,
    completeWaveDeskOnly: true,
    offWaterDeskOnly: true,
    sceneChangeDeskOnly: false,
  },
  duplicates: {
    nearDistance: 6,
    nearMinMatches: 6,
    matchStrongDistance: 2,
    matchStrongFrames: 6,
    matchWeakDistance: 5,
    matchWeakFrames: 6,
  },
};

type Shape = { [key: string]: "string" | "number" | "boolean" | Shape };

const SHAPE: Shape = {
  version: "string",
  vision: { prompt: "string" },
  modality: {
    refusalConfidence: "number",
    sureConfidence: "number",
    poolRefusalConfidence: "number",
    cutOffConfidence: "number",
    completeWaveDeskOnly: "boolean",
    offWaterDeskOnly: "boolean",
    sceneChangeDeskOnly: "boolean",
  },
  duplicates: {
    nearDistance: "number",
    nearMinMatches: "number",
    matchStrongDistance: "number",
    matchStrongFrames: "number",
    matchWeakDistance: "number",
    matchWeakFrames: "number",
  },
};

function check(value: unknown, shape: Shape, path: string): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return `${path || "rules"} is not an object`;
  const record = value as Record<string, unknown>;
  for (const [key, kind] of Object.entries(shape)) {
    const at = path ? `${path}.${key}` : key;
    const item = record[key];
    if (typeof kind === "object") {
      const problem = check(item, kind, at);
      if (problem) return problem;
    } else if (typeof item !== kind || (kind === "number" && !Number.isFinite(item as number))) {
      return `${at} must be a ${kind}`;
    } else if (kind === "string" && !(item as string).trim()) {
      return `${at} is empty`;
    }
  }
  return null;
}

/** Parses GSR_DESK_RULES: JSON, or "base64:" followed by base64 JSON. Throws with the field name only, never a value. */
export function parseDeskRules(raw: string): DeskRules {
  const text = raw.trim().startsWith("base64:") ? Buffer.from(raw.trim().slice(7), "base64").toString("utf8") : raw;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("GSR_DESK_RULES is not valid JSON");
  }
  const problem = check(value, SHAPE, "");
  if (problem) throw new Error(`GSR_DESK_RULES: ${problem}`);
  return value as DeskRules;
}

export type LoadedDeskRules = { rules: DeskRules; source: "private" | "neutral" };

export function loadDeskRules(env: { [key: string]: string | undefined }): LoadedDeskRules {
  const raw = env.GSR_DESK_RULES;
  if (!raw?.trim()) return { rules: NEUTRAL_DESK_RULES, source: "neutral" };
  try {
    return { rules: parseDeskRules(raw), source: "private" };
  } catch (error) {
    // The build step (scripts/desk-rules-check.mjs) fails the deploy on a bad value; at run time fall back safely.
    console.error(`desk rules: ${(error as Error).message}; using neutral defaults`);
    return { rules: NEUTRAL_DESK_RULES, source: "neutral" };
  }
}

const loaded = loadDeskRules(typeof process === "undefined" ? {} : process.env);

/** The rules this server runs with. */
export const DESK_RULES: DeskRules = loaded.rules;
export const DESK_RULES_SOURCE: "private" | "neutral" = loaded.source;
