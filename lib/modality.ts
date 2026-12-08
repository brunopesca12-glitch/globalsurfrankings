import { THEMES, themeBySlug, type SizeLevel, type ThemeDefinition } from "@/lib/catalogue";

export type WaveSetting = "ocean" | "pool" | "unknown";
export type WaveStance = "frontside" | "backside" | "unknown";
export type WaveAnswer = "yes" | "no" | "unknown";
export type WaveSize = "small" | "medium" | "large" | "unknown";
export type WaveDirection = "left" | "right" | "unknown";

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
  /** Which way the surfer travels along the wave, from the surfer's own point of view. */
  direction?: WaveDirection;
  /** yes: at least one sampled still shows footage out of the water (sand, walking in, chatting on the shore). */
  offWater?: WaveAnswer;
  /** yes: the stills show more than one scene (a second wave or ride, a jump to another place or time). */
  sceneChange?: WaveAnswer;
};

export type ModalityDecision =
  | { outcome: "fit" | "uncertain" | "unfit"; note: string }
  | { outcome: "refused"; note: string; notePt: string; goTo?: string };

/** Bruno, 08/12 13:00: a pool wave is never accepted outside Pool Ride. */
export const POOL_RIDE_SLUG = "wave-pool";
export const POOL_GOES_IN_POOL_RIDE = { en: "Pool waves go in Pool Ride.", pt: "Ondas de piscina vão em Pool Ride." } as const;
export const OCEAN_NOT_IN_POOL_RIDE = {
  en: "Ocean waves do not go in Pool Ride.",
  pt: "Ondas de oceano não vão em Pool Ride.",
} as const;

/** Bruno, 08/12 t692u (Kai 15:46): footage out of the water is refused, asking the surfer to edit to the ride only. */
export const OFF_WATER = {
  en: "Your video has footage out of the water. Edit it to the ride only and resubmit.",
  pt: "Seu vídeo tem cenas fora da água. Edite só a onda e reenvie.",
} as const;

/** goTo value meaning "stay in this title, choose another video" (the form clears the file and hides the refusal). */
export const SAME_TITLE = "same";

/** Bruno, 08/12: the clip must hold the whole ride. Refusal text (EN and PT), asking for the full ride. */
export const CUT_OFF_WAVE = {
  en: "This wave looks cut off before the ride ends. Resubmit the full ride.",
  pt: "Essa onda parece cortada antes do fim da manobra. Reenvie a onda completa.",
} as const;

/** Every title refuses at this confidence or above, never below (Kai 08/12 15:12). */
export const REFUSAL_CONFIDENCE = 0.8;

const SIZE_ORDER: Record<SizeLevel, number> = { small: 0, medium: 1, large: 2 };
const SIZE_WORD = {
  small: { en: "small", pt: "pequena" },
  medium: { en: "medium", pt: "média" },
  large: { en: "big", pt: "grande" },
} as const;
const STANCE_PT = { frontside: "frontside", backside: "backside" } as const;
const SMALL_WAVE_SLUG = "best-small-wave";

type Refusal = { en: string; pt: string; goTo?: string };

/** Reason a wave smaller than the title's minimum is refused. A small wave is offered Best Small-Wave Performance. */
export function tooSmallRefusal(theme: ThemeDefinition): Refusal {
  const small = themeBySlug(SMALL_WAVE_SLUG);
  return {
    en: `This looks like a small wave, and ${theme.name} takes bigger waves only.${small ? ` A small wave can go in ${small.name}.` : ""}`,
    pt: `Parece uma onda pequena, e ${theme.namePt} só aceita ondas maiores.${small ? ` Uma onda pequena pode entrar em ${small.namePt}.` : ""}`,
    ...(small && small.slug !== theme.slug ? { goTo: small.slug } : { goTo: SAME_TITLE }),
  };
}

/** Reason a wave bigger than the title's maximum is refused. */
export function tooBigRefusal(theme: ThemeDefinition): Refusal {
  return {
    en: `This looks like a big wave, and ${theme.name} takes smaller waves only.`,
    pt: `Parece uma onda grande, e ${theme.namePt} só aceita ondas menores.`,
    goTo: SAME_TITLE,
  };
}

/** Reason a wave that breaks the other way is refused. `reading` is the direction the video shows. */
export function directionRefusal(theme: ThemeDefinition, reading: "left" | "right"): Refusal {
  const en = { left: "left", right: "right" } as const;
  const pt = { left: "esquerda", right: "direita" } as const;
  const wanted = reading === "left" ? "right" : "left";
  return {
    en: `This wave goes to the ${en[reading]}, and ${theme.name} takes waves going to the ${en[wanted]} only.`,
    pt: `Esta onda vai para a ${pt[reading]}, e ${theme.namePt} só aceita ondas para a ${pt[wanted]}.`,
    goTo: SAME_TITLE,
  };
}

/** Reason a ride of the other stance is refused. The ride is offered the title of its own stance when there is one. */
export function stanceRefusal(theme: ThemeDefinition, reading: "frontside" | "backside"): Refusal {
  const own = themeBySlug(reading);
  return {
    en: `This looks like a ${reading} ride, and ${theme.name} takes ${theme.criteria.stance} rides only.${own ? ` ${reading === "frontside" ? "Frontside" : "Backside"} rides go in ${own.name}.` : ""}`,
    pt: `Parece uma linha de ${STANCE_PT[reading]}, e ${theme.namePt} só aceita linhas de ${theme.criteria.stance}.${own ? ` Linhas de ${STANCE_PT[reading]} vão em ${own.namePt}.` : ""}`,
    goTo: own && own.slug !== theme.slug ? own.slug : SAME_TITLE,
  };
}

/** Every refusal text a title can give, so a refusal shown in the form can be turned back into its resubmit target. */
function allRefusals(): Refusal[] {
  const list: Refusal[] = [
    { ...POOL_GOES_IN_POOL_RIDE, goTo: POOL_RIDE_SLUG },
    { ...OCEAN_NOT_IN_POOL_RIDE },
    { ...CUT_OFF_WAVE, goTo: SAME_TITLE },
    { ...OFF_WATER, goTo: SAME_TITLE },
    { ...SCENE_CHANGE, goTo: SAME_TITLE },
  ];
  for (const theme of THEMES) {
    list.push(tooSmallRefusal(theme), tooBigRefusal(theme), directionRefusal(theme, "left"), directionRefusal(theme, "right"));
    list.push(stanceRefusal(theme, "frontside"), stanceRefusal(theme, "backside"));
  }
  return list;
}

/** The theme to offer for a resubmit after a refusal, when there is one. SAME_TITLE means: stay, choose another video. */
export function refusalGoTo(error: string | null | undefined): string | undefined {
  if (!error) return undefined;
  return allRefusals().find((item) => item.en === error || item.pt === error)?.goTo;
}

/** Below this, a hard miss is not trusted and the wave waits for a person. */
export const SURE_CONFIDENCE = 0.72;
/** A pool reading in an ocean theme is refused only at or above this confidence (Kai 08/12 14:02). */
export const POOL_REFUSAL_CONFIDENCE = 0.8;
/** A clip is refused as cut off only when the surfer is clearly still riding in the last still and confidence is at or above this (Kai 08/12 15:09). */
export const CUT_OFF_CONFIDENCE = 0.8;
/**
 * Kai 08/12 15:37: the complete-wave check only flags for the desk and never auto-refuses, until it is tuned.
 * Measured on Bruno's clips: 10 of 28 masters (<= 25 s) were read stillRiding=yes at confidence >= 0.8.
 */
export const COMPLETE_WAVE_DESK_ONLY = true;

/**
 * Measured 08/12 on Bruno's 28 masters + 3 full takes: B08, an accepted master (lineup in the water, a bystander on the
 * pool edge), read offWater yes at 0.9. So offWater is desk-only: an off-water reading only flags for the desk and never refuses.
 */
export const OFF_WATER_DESK_ONLY = true;

/**
 * Plano v2 item 5 / Plano v3 §2 step 1 (Bruno t625u via Kai 19:00): a CLEAR scene change (a second wave, a cut to
 * another place or time) is refused at confidence >= 0.8. Measured 08/12 on Bruno's 28 masters with 16 stills and the
 * tuned prompt: 0/28 false refusals (before, 5 stills: 0/28) and 2/2 synthetic two-wave clips caught (before: 0/2).
 * auditoria/2026-12-08-batch/desk-step1/results.tsv. Everything else stays desk-only.
 */
export const SCENE_CHANGE_DESK_ONLY = false;

/** Refusal text for a clear scene change (EN and PT), asking for one continuous wave. */
export const SCENE_CHANGE = {
  en: "Your video changes scene (a second wave or a cut). Send one continuous wave only and resubmit.",
  pt: "Seu vídeo muda de cena (uma segunda onda ou um corte). Envie só uma onda contínua e reenvie.",
} as const;

export const MAYBE_SCENE_CHANGE_NOTE =
  "This clip may change scene (a second wave or a cut). It is in, and the desk will review it.";

export const MAYBE_OFF_WATER_NOTE =
  "This clip may show footage out of the water. It is in, and the desk will review it.";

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
  const theme = themeBySlug(themeSlug);
  if (!theme) {
    return { outcome: "uncertain", note: UNCERTAIN_NOTE };
  }
  return judgeTheme(theme, observation);
}

/** The same decision for a title given as a definition, so each declared criterion can be tested on its own. */
export function judgeTheme(theme: ThemeDefinition, observation: WaveObservation): ModalityDecision {
  const themeSlug = theme.slug;
  const criteria = theme.criteria;
  const sure = observation.confidence >= REFUSAL_CONFIDENCE;
  // Kai 08/12 14:02: a pool reading in an ocean theme is refused only at confidence >= 0.8.
  if (observation.setting === "pool" && criteria.setting === "ocean" && sure) {
    return {
      outcome: "refused",
      note: POOL_GOES_IN_POOL_RIDE.en,
      notePt: POOL_GOES_IN_POOL_RIDE.pt,
      goTo: POOL_RIDE_SLUG,
    };
  }
  // Kai 08/12 15:46: footage out of the water is refused only at confidence >= 0.8.
  if (observation.offWater === "yes") {
    if (!OFF_WATER_DESK_ONLY && sure) {
      return { outcome: "refused", note: OFF_WATER.en, notePt: OFF_WATER.pt, goTo: SAME_TITLE };
    }
    return { outcome: "uncertain", note: MAYBE_OFF_WATER_NOTE };
  }
  // Plano v3 §2 step 1: a clear scene change (>= 0.8) is refused; below that it goes to the desk.
  if (observation.sceneChange === "yes") {
    if (!SCENE_CHANGE_DESK_ONLY && sure) {
      return { outcome: "refused", note: SCENE_CHANGE.en, notePt: SCENE_CHANGE.pt, goTo: SAME_TITLE };
    }
    return { outcome: "uncertain", note: MAYBE_SCENE_CHANGE_NOTE };
  }
  if (criteria.completeRide) {
    // Kai 08/12 15:09: still clearly riding in the last frame at confidence >= 0.8 means the ride is cut off.
    // Kai 08/12 15:37: desk-only until tuned, because complete clips of Bruno's were read as still riding (see COMPLETE_WAVE_DESK_ONLY).
    if (COMPLETE_WAVE_DESK_ONLY && observation.stillRiding === "yes") {
      return { outcome: "uncertain", note: MAYBE_CUT_OFF_NOTE };
    }
    if (observation.stillRiding === "yes" && sure) {
      return { outcome: "refused", note: CUT_OFF_WAVE.en, notePt: CUT_OFF_WAVE.pt, goTo: SAME_TITLE };
    }
    // Below 0.8 a still-riding reading is not trusted to refuse, and is never cleared either: the desk looks.
    if (observation.stillRiding === "yes") {
      return { outcome: "uncertain", note: MAYBE_CUT_OFF_NOTE };
    }
  }
  // Kai 08/12 15:12: size, direction and stance are checked only when the title declares them, and refuse only when sure.
  if (sure) {
    const refusal = criterionRefusal(theme, observation);
    if (refusal) return { outcome: "refused", note: refusal.en, notePt: refusal.pt, goTo: refusal.goTo };
  }

  if (!(observation.confidence >= SURE_CONFIDENCE)) {
    return { outcome: "uncertain", note: UNCERTAIN_NOTE };
  }

  // A pool reading in an ocean theme below the refusal confidence waits for the desk; it is never cleared.
  if (observation.setting === "pool" && criteria.setting === "ocean") {
    return held("This looks like a pool wave. Pool waves belong in Pool Ride.");
  }

  if (observation.setting === "ocean" && criteria.setting === "pool") {
    return { outcome: "refused", note: OCEAN_NOT_IN_POOL_RIDE.en, notePt: OCEAN_NOT_IN_POOL_RIDE.pt };
  }

  const specific = specificRule(themeSlug, observation);
  if (specific) return specific;

  if (observation.setting === "unknown") {
    return unsure(themeSlug, "We could not tell an ocean wave from a pool wave.");
  }
  return { outcome: "fit", note: `This wave fits ${titleName(themeSlug)}.` };
}

/** The first declared size, direction or stance criterion the reading clearly breaks. */
function criterionRefusal(theme: ThemeDefinition, observation: WaveObservation): Refusal | null {
  const { minSize, maxSize, direction, stance } = theme.criteria;
  if (observation.size !== "unknown") {
    const size = observation.size as SizeLevel;
    if (minSize && SIZE_ORDER[size] < SIZE_ORDER[minSize]) return tooSmallRefusal(theme);
    if (maxSize && SIZE_ORDER[size] > SIZE_ORDER[maxSize]) return tooBigRefusal(theme);
  }
  if (direction && observation.direction && observation.direction !== "unknown" && observation.direction !== direction) {
    return directionRefusal(theme, observation.direction);
  }
  if (stance && observation.stance !== "unknown" && observation.stance !== stance) {
    return stanceRefusal(theme, observation.stance);
  }
  return null;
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
