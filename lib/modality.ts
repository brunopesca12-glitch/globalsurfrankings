import { themeBySlug } from "@/lib/catalogue";

export type WaveSetting = "ocean" | "pool" | "unknown";
export type WaveStance = "frontside" | "backside" | "unknown";
export type WaveAnswer = "yes" | "no" | "unknown";
export type WaveSize = "small" | "medium" | "large" | "unknown";

/** What the frames show. `confidence` covers the whole read, from 0 to 1. */
export type WaveObservation = {
  setting: WaveSetting;
  stance: WaveStance;
  tube: WaveAnswer;
  aerial: WaveAnswer;
  size: WaveSize;
  paddleIn: WaveAnswer;
  confidence: number;
  /** Visible coordinates, an address, a school, or a name drawn on the picture. */
  overlay?: WaveAnswer;
  /** yes: in the last still of the clip the surfer is clearly still riding, so the clip looks cut off before the ride ends. */
  stillRiding?: WaveAnswer;
};

export type ModalityDecision =
  | { outcome: "fit" | "uncertain" | "unfit"; note: string }
  | { outcome: "refused"; note: string; goTo?: string };

/** Bruno, 08/12 13:00: a pool wave is never accepted outside Pool Ride. */
export const POOL_RIDE_SLUG = "wave-pool";
export const POOL_GOES_IN_POOL_RIDE = { en: "Pool waves go in Pool Ride.", pt: "Ondas de piscina vão em Pool Ride." } as const;
export const OCEAN_NOT_IN_POOL_RIDE = {
  en: "Ocean waves do not go in Pool Ride.",
  pt: "Ondas de oceano não vão em Pool Ride.",
} as const;

/** goTo value meaning "stay in this title, choose another video" (the form clears the file and hides the refusal). */
export const SAME_TITLE = "same";

/** Bruno, 08/12: the clip must hold the whole ride. Refusal text (EN and PT), asking for the full ride. */
export const CUT_OFF_WAVE = {
  en: "This wave looks cut off before the ride ends. Resubmit the full ride.",
  pt: "Essa onda parece cortada antes do fim da manobra. Reenvie a onda completa.",
} as const;

/** The theme to offer for a resubmit after a refusal, when there is one. */
export function refusalGoTo(error: string | null | undefined): string | undefined {
  if (error === POOL_GOES_IN_POOL_RIDE.en || error === POOL_GOES_IN_POOL_RIDE.pt) return POOL_RIDE_SLUG;
  if (error === CUT_OFF_WAVE.en || error === CUT_OFF_WAVE.pt) return SAME_TITLE;
  return undefined;
}

/** Below this, a hard miss is not trusted and the wave waits for a person. */
export const SURE_CONFIDENCE = 0.72;
/** A pool reading in an ocean theme is refused only at or above this confidence (Kai 08/12 14:02). */
export const POOL_REFUSAL_CONFIDENCE = 0.8;
/** A clip is refused as cut off only when the surfer is clearly still riding in the last still and confidence is at or above this (Kai 08/12 15:09). */
export const CUT_OFF_CONFIDENCE = 0.8;

export const MAYBE_CUT_OFF_NOTE =
  "The last moment of this clip may still show the ride. It is in, and the desk will review whether the wave is complete.";

const UNCERTAIN_NOTE =
  "The automatic check was not confident this wave fits the title. It is in, and the desk will review it.";

function titleName(slug: string): string {
  return themeBySlug(slug)?.name ?? "this title";
}

function unsure(slug: string, detail: string): ModalityDecision {
  return {
    outcome: "uncertain",
    note: `${detail} It is in ${titleName(slug)}, and the desk will review it.`,
  };
}

function held(detail: string): ModalityDecision {
  return {
    outcome: "unfit",
    note: `${detail} It is in, and the desk will review it.`,
  };
}

/**
 * Turns a frame reading into a title decision.
 * A clear miss on tube, size or stance stays in the title and waits for the desk.
 * A sure ocean/pool mismatch is a refusal.
 */
export function judgeModality(themeSlug: string, observation: WaveObservation): ModalityDecision {
  if (!themeBySlug(themeSlug)) {
    return { outcome: "uncertain", note: UNCERTAIN_NOTE };
  }
  // Kai 08/12 14:02: a pool reading in an ocean theme is refused only at confidence >= 0.8.
  if (observation.setting === "pool" && themeSlug !== POOL_RIDE_SLUG && observation.confidence >= POOL_REFUSAL_CONFIDENCE) {
    return { outcome: "refused", note: POOL_GOES_IN_POOL_RIDE.en, goTo: POOL_RIDE_SLUG };
  }
  // Kai 08/12 15:09: still clearly riding in the last frame at confidence >= 0.8 means the ride is cut off.
  if (observation.stillRiding === "yes" && observation.confidence >= CUT_OFF_CONFIDENCE) {
    return { outcome: "refused", note: CUT_OFF_WAVE.en };
  }
  // Below 0.8 a still-riding reading is not trusted to refuse, and is never cleared either: the desk looks.
  if (observation.stillRiding === "yes") {
    return { outcome: "uncertain", note: MAYBE_CUT_OFF_NOTE };
  }

  if (!(observation.confidence >= SURE_CONFIDENCE)) {
    return { outcome: "uncertain", note: UNCERTAIN_NOTE };
  }

  // A pool reading in an ocean theme below the refusal confidence waits for the desk; it is never cleared.
  if (observation.setting === "pool" && themeSlug !== POOL_RIDE_SLUG) {
    return held("This looks like a pool wave. Pool waves belong in Pool Ride.");
  }

  if (observation.setting === "ocean" && themeSlug === POOL_RIDE_SLUG) {
    return { outcome: "refused", note: OCEAN_NOT_IN_POOL_RIDE.en };
  }

  const specific = specificRule(themeSlug, observation);
  if (specific) return specific;

  if (observation.setting === "unknown") {
    return unsure(themeSlug, "We could not tell an ocean wave from a pool wave.");
  }
  return { outcome: "fit", note: `This wave fits ${titleName(themeSlug)}.` };
}

function specificRule(themeSlug: string, observation: WaveObservation): ModalityDecision | null {
  switch (themeSlug) {
    case "best-tube":
      if (observation.tube === "no") {
        return held("No tube shows in this clip, so it may not fit Best Tube.");
      }
      if (observation.tube !== "yes") return unsure(themeSlug, "We could not see a tube.");
      return null;
    case "best-aerial":
      if (observation.aerial === "no") {
        return held("No aerial shows in this clip, so it may not fit Best Aerial.");
      }
      if (observation.aerial !== "yes") return unsure(themeSlug, "We could not see an aerial.");
      return null;
    case "biggest-paddle-in":
      if (observation.size === "small") {
        return held("This wave is small for Biggest Paddle-In Wave.");
      }
      if (observation.paddleIn === "no") {
        return held("This does not look paddle-in. Biggest Paddle-In Wave does not take a tow-in.");
      }
      if (observation.size !== "large") return unsure(themeSlug, "This does not clearly look like a big wave.");
      if (observation.paddleIn !== "yes") return unsure(themeSlug, "We could not see a paddle-in takeoff.");
      return null;
    case "best-small-wave":
      if (observation.size === "large") {
        return held("This wave is large for Best Small-Wave Performance.");
      }
      if (observation.size !== "small") return unsure(themeSlug, "This may be above waist-high.");
      return null;
    case "frontside":
      if (observation.stance === "backside") {
        return held("This looks backside, so it may not fit Frontside Lines.");
      }
      if (observation.stance !== "frontside") return unsure(themeSlug, "We could not tell frontside from backside.");
      return null;
    case "backside":
      if (observation.stance === "frontside") {
        return held("This looks frontside, so it may not fit Backside Lines.");
      }
      if (observation.stance !== "backside") return unsure(themeSlug, "We could not tell frontside from backside.");
      return null;
    case "wave-pool":
      if (observation.setting !== "pool") return unsure(themeSlug, "We could not see a pool wave.");
      return null;
    default:
      return unsure(themeSlug, "This title could not be checked.");
  }
}
