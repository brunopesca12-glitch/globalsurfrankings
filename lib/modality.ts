import { THEMES, themeBySlug, type SizeLevel, type ThemeDefinition } from "@/lib/catalogue";
import { DESK_RULES, type DeskRules } from "@/lib/desk-rules";

export type WaveSetting = "ocean" | "pool" | "unknown";
export type WaveStance = "frontside" | "backside" | "unknown";
export type WaveAnswer = "yes" | "no" | "unknown";
export type WaveSize = "small" | "medium" | "large" | "unknown";
export type WaveDirection = "left" | "right" | "unknown";
export type WaveStanceFoot = "regular" | "goofy" | "unknown";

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
  /** yes: in the first still the wave is already mid-maneuver (standing/riding, no paddle or takeoff). */
  startsMidRide?: WaveAnswer;
  stanceFoot?: WaveStanceFoot;
  /** yes: stance matches the profile references. no: inverted regular/goofy. unknown: no references or unsure. */
  referenceStance?: WaveAnswer;
  /** yes: body build matches the profile references. no: clearly different. */
  referenceBuild?: WaveAnswer;
  /** yes: compatible with profile division/gender/age. no: clear incompatibility. */
  profileFit?: WaveAnswer;
  /** Which way the surfer travels along the wave, from the surfer's own point of view. */
  direction?: WaveDirection;
  /** yes: at least one sampled still shows footage out of the water (sand, walking in, chatting on the shore). */
  offWater?: WaveAnswer;
  /** yes: the stills show more than one scene (a second wave or ride, a jump to another place or time). */
  sceneChange?: WaveAnswer;
};

export type ModalityDecision =
  | { outcome: "fit" | "uncertain" | "unfit"; note: string }
  | { outcome: "refused"; note: string; notePt: string; goTo?: string }
  | {
      outcome: "cutoff";
      note: string;
      notePt: string;
      /** Clear title miss that still applies when the clip also looks cut off. */
      refusal?: { note: string; notePt: string; goTo?: string };
    };

/** A pool wave is never accepted outside a Pool modality. */
export const POOL_RIDE_SLUG = "pool-tube";
export const POOL_GOES_IN_POOL_RIDE = { en: "Pool waves go in a Pool modality.", pt: "Ondas de piscina vão em uma modalidade de piscina." } as const;
export const OCEAN_NOT_IN_POOL_RIDE = {
  en: "Ocean waves do not go in a Pool modality.",
  pt: "Ondas de oceano não vão em uma modalidade de piscina.",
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

/** Art. 9: the clip may not show the whole wave. Alert, not a hard refusal. */
export const CUT_OFF_ALERT = {
  en: "This clip may not show the whole wave, from its beginning to its end. A clip that shows only part of the wave cannot be approved.",
  pt: "Este clipe pode não mostrar a onda inteira, do início ao fim. Um clipe que mostra só parte da onda não pode ser aprovado.",
} as const;

export const CUT_OFF_SUBMITTED_NOTE = "surfer submitted despite cut-off alert";

export const NO_TUBE = {
  en: "No tube shows in this clip. Tube takes waves with a tube.",
  pt: "Não aparece um tubo neste clipe. Tubo aceita ondas com tubo.",
} as const;

export const NO_AERIAL = {
  en: "No aerial shows in this clip. Aerial takes waves with an aerial.",
  pt: "Não aparece um aéreo neste clipe. Aéreo aceita ondas com aéreo.",
} as const;
export const NOT_PADDLE_IN = {
  en: "This does not look paddle-in. Big Wave Paddle-In does not take a tow-in.",
  pt: "Isto não parece remada. Onda Grande Remada não aceita reboque.",
} as const;

export const SAME_SURFER_NOTE =
  "The automatic check found a glaring mismatch with this profile. It is held for desk review.";

/**
 * Thresholds and which checks refuse on their own are desk anti-fraud rules. Their values come from the
 * private rules (lib/desk-rules.ts, GSR_DESK_RULES); the logic that applies them is below, in the open.
 */
type ModalityRules = DeskRules["modality"];

/** Every title refuses at this confidence or above, never below. */
export const REFUSAL_CONFIDENCE = DESK_RULES.modality.refusalConfidence;

const SIZE_ORDER: Record<SizeLevel, number> = { small: 0, medium: 1, large: 2 };
const SIZE_WORD = {
  small: { en: "small", pt: "pequena" },
  medium: { en: "medium", pt: "média" },
  large: { en: "big", pt: "grande" },
} as const;
const STANCE_PT = { frontside: "frontside", backside: "backside" } as const;
const SMALL_WAVE_SLUG = "small-beach-break";

type Refusal = { en: string; pt: string; goTo?: string };

const TUBE_MODALITY_SLUGS = ["tube", "tube-of-consequence", "step-off-tube", "pool-tube"] as const;

function isTubeModality(themeSlug: string): boolean {
  return (TUBE_MODALITY_SLUGS as readonly string[]).includes(themeSlug);
}

/** Lines title offered after a clear no-tube refusal, only when stance is frontside or backside. */
export function noTubeSuggestedSlug(themeSlug: string, stance: WaveStance): string | undefined {
  if (!isTubeModality(themeSlug)) return undefined;
  if (stance !== "frontside" && stance !== "backside") return undefined;
  const pool = themeBySlug(themeSlug)?.poolOnly === true;
  if (pool) return stance === "frontside" ? "pool-frontside-lines" : "pool-backside-lines";
  return stance === "frontside" ? "frontside-lines" : "backside-lines";
}

/** No-tube warning. Suggests the matching Lines modality only when stance is clear. */
export function noTubeRefusal(themeSlug: string, stance: WaveStance): Refusal {
  const theme = themeBySlug(themeSlug);
  const title = theme?.name ?? "Tube";
  const titlePt = theme?.namePt ?? "Tubo";
  const suggestedSlug = noTubeSuggestedSlug(themeSlug, stance);
  const suggested = suggestedSlug ? themeBySlug(suggestedSlug) : undefined;
  const en = `No tube shows in this clip. ${title} takes waves with a tube.`;
  const pt = `Não aparece um tubo neste clipe. ${titlePt} aceita ondas com tubo.`;
  if (!suggested) return { en, pt, goTo: SAME_TITLE };
  return {
    en: `${en} This ride can go in ${suggested.name}.`,
    pt: `${pt} Esta onda pode entrar em ${suggested.namePt}.`,
    goTo: suggested.slug,
  };
}

/** Reason a wave smaller than the title's minimum is refused. A small wave is offered Small Beach Break. */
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
  const ownSlug = theme.poolOnly
    ? reading === "frontside"
      ? "pool-frontside-lines"
      : "pool-backside-lines"
    : reading === "frontside"
      ? "frontside-lines"
      : "backside-lines";
  const own = themeBySlug(ownSlug);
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
    { ...NO_TUBE, goTo: SAME_TITLE },
    ...TUBE_MODALITY_SLUGS.flatMap((slug) => [
      noTubeRefusal(slug, "unknown"),
      noTubeRefusal(slug, "frontside"),
      noTubeRefusal(slug, "backside"),
    ]),
    { ...NO_AERIAL, goTo: SAME_TITLE },
    { ...NOT_PADDLE_IN, goTo: SAME_TITLE },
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
  const refusals = allRefusals();
  const match = (text: string) => refusals.find((item) => item.en === text || item.pt === text)?.goTo;
  const whole = match(error);
  if (whole) return whole;
  for (const line of error.split("\n")) {
    const found = match(line.trim());
    if (found) return found;
  }
  return undefined;
}

/** Below this, a hard miss is not trusted and the wave waits for a person. */
export const SURE_CONFIDENCE = DESK_RULES.modality.sureConfidence;
/** A pool reading in an ocean theme is refused only at or above this confidence. */
export const POOL_REFUSAL_CONFIDENCE = DESK_RULES.modality.poolRefusalConfidence;
/** A clip is refused as cut off only when the surfer is clearly still riding in the last still and confidence is at or above this. */
export const CUT_OFF_CONFIDENCE = DESK_RULES.modality.cutOffConfidence;
/** true: the complete-wave check only flags for the desk and never refuses. */
export const COMPLETE_WAVE_DESK_ONLY = DESK_RULES.modality.completeWaveDeskOnly;
/** true: an off-water reading only flags for the desk and never refuses. */
export const OFF_WATER_DESK_ONLY = DESK_RULES.modality.offWaterDeskOnly;
/** true: a scene-change reading only flags for the desk and never refuses; false: a sure scene change is refused. */
export const SCENE_CHANGE_DESK_ONLY = DESK_RULES.modality.sceneChangeDeskOnly;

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
 * A sure clear miss is refused. Unknown, low-confidence, failed or missing readings wait for the desk.
 */
export function judgeModality(
  themeSlug: string,
  observation: WaveObservation,
  rules: ModalityRules = DESK_RULES.modality,
): ModalityDecision {
  const theme = themeBySlug(themeSlug);
  if (!theme) {
    return { outcome: "uncertain", note: UNCERTAIN_NOTE };
  }
  return judgeTheme(theme, observation, rules);
}

/** The same decision for a title given as a definition, so each declared criterion can be tested on its own. */
export function judgeTheme(
  theme: ThemeDefinition,
  observation: WaveObservation,
  rules: ModalityRules = DESK_RULES.modality,
): ModalityDecision {
  const themeSlug = theme.slug;
  const criteria = theme.criteria;
  const sure = observation.confidence >= rules.refusalConfidence;
  // A pool reading in an ocean theme is refused only when sure.
  if (observation.setting === "pool" && criteria.setting === "ocean" && sure) {
    return {
      outcome: "refused",
      note: POOL_GOES_IN_POOL_RIDE.en,
      notePt: POOL_GOES_IN_POOL_RIDE.pt,
      goTo: POOL_RIDE_SLUG,
    };
  }
  // Footage out of the water is refused only when the check is not desk-only and the reading is sure.
  if (observation.offWater === "yes") {
    if (!rules.offWaterDeskOnly && sure) {
      return { outcome: "refused", note: OFF_WATER.en, notePt: OFF_WATER.pt, goTo: SAME_TITLE };
    }
    return { outcome: "uncertain", note: MAYBE_OFF_WATER_NOTE };
  }
  // A sure scene change (a second wave or a cut) is refused. An uncertain reading still goes to the desk,
  // so a long single wave is not refused by mistake. The desk-only flag does not keep a sure second wave.
  if (observation.sceneChange === "yes") {
    if (sure) {
      return { outcome: "refused", note: SCENE_CHANGE.en, notePt: SCENE_CHANGE.pt, goTo: SAME_TITLE };
    }
    return { outcome: "uncertain", note: MAYBE_SCENE_CHANGE_NOTE };
  }
  const cutOff =
    Boolean(criteria.completeRide) && (observation.stillRiding === "yes" || observation.startsMidRide === "yes");
  const finish = (decision: ModalityDecision): ModalityDecision => {
    if (!cutOff) return decision;
    if (decision.outcome === "refused") {
      return {
        outcome: "cutoff",
        note: CUT_OFF_ALERT.en,
        notePt: CUT_OFF_ALERT.pt,
        refusal: {
          note: decision.note,
          notePt: decision.notePt,
          ...(decision.goTo ? { goTo: decision.goTo } : {}),
        },
      };
    }
    return { outcome: "cutoff", note: CUT_OFF_ALERT.en, notePt: CUT_OFF_ALERT.pt };
  };
  // Size, direction and stance are checked only when the title declares them, and refuse only when sure.
  if (sure) {
    const refusal = criterionRefusal(theme, observation);
    if (refusal) return finish({ outcome: "refused", note: refusal.en, notePt: refusal.pt, goTo: refusal.goTo });
    const specificRefuse = specificClearNo(themeSlug, observation);
    if (specificRefuse) {
      return finish({
        outcome: "refused",
        note: specificRefuse.en,
        notePt: specificRefuse.pt,
        goTo: specificRefuse.goTo ?? SAME_TITLE,
      });
    }
  }

  if (!(observation.confidence >= rules.sureConfidence)) {
    return finish({ outcome: "uncertain", note: UNCERTAIN_NOTE });
  }

  // A pool reading in an ocean theme below the refusal confidence waits for the desk; it is never cleared.
  if (observation.setting === "pool" && criteria.setting === "ocean") {
    return finish(held("This looks like a pool wave. Pool waves belong in a Pool modality."));
  }

  if (observation.setting === "ocean" && criteria.setting === "pool") {
    return finish({ outcome: "refused", note: OCEAN_NOT_IN_POOL_RIDE.en, notePt: OCEAN_NOT_IN_POOL_RIDE.pt });
  }

  const specific = specificRule(themeSlug, observation);
  if (specific) return finish(specific);

  if (observation.setting === "unknown") {
    return finish(unsure(themeSlug, "We could not tell an ocean wave from a pool wave."));
  }
  return finish({ outcome: "fit", note: `This wave fits ${titleName(themeSlug)}.` });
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

function specificClearNo(themeSlug: string, observation: WaveObservation): Refusal | null {
  if (isTubeModality(themeSlug) && observation.tube === "no") {
    return noTubeRefusal(themeSlug, observation.stance);
  }
  if ((themeSlug === "aerial" || themeSlug === "pool-aerial") && observation.aerial === "no") return { ...NO_AERIAL, goTo: SAME_TITLE };
  if (themeSlug === "big-wave-paddle-in" && observation.paddleIn === "no") return { ...NOT_PADDLE_IN, goTo: SAME_TITLE };
  return null;
}

function specificRule(themeSlug: string, observation: WaveObservation): ModalityDecision | null {
  switch (themeSlug) {
    case "tube":
    case "tube-of-consequence":
    case "step-off-tube":
    case "pool-tube":
      if (observation.tube === "no") {
        return held("No tube shows in this clip, so it may not fit this modality.");
      }
      if (observation.tube !== "yes") return unsure(themeSlug, "We could not see a tube.");
      return null;
    case "aerial":
    case "pool-aerial":
      if (observation.aerial === "no") {
        return held("No aerial shows in this clip, so it may not fit this modality.");
      }
      if (observation.aerial !== "yes") return unsure(themeSlug, "We could not see an aerial.");
      return null;
    case "big-wave-paddle-in":
      if (observation.size === "small") {
        return held("This wave is small for Big Wave Paddle-In.");
      }
      if (observation.paddleIn === "no") {
        return held("This does not look paddle-in. Big Wave Paddle-In does not take a tow-in.");
      }
      if (observation.size !== "large") return unsure(themeSlug, "This does not clearly look like a big wave.");
      if (observation.paddleIn !== "yes") return unsure(themeSlug, "We could not see a paddle-in takeoff.");
      return null;
    case "big-wave-tow-in":
      if (observation.size === "small") {
        return held("This wave is small for Big Wave Tow-In.");
      }
      if (observation.paddleIn === "yes") {
        return held("This looks paddle-in. Big Wave Tow-In takes a tow.");
      }
      if (observation.size !== "large") return unsure(themeSlug, "This does not clearly look like a big wave.");
      return null;
    case "small-beach-break":
      if (observation.size === "large") {
        return held("This wave is large for Small Beach Break.");
      }
      if (observation.size !== "small") return unsure(themeSlug, "This may be above waist-high.");
      return null;
    case "frontside-lines":
    case "big-frontside-lines":
    case "pool-frontside-lines":
      if (observation.stance === "backside") {
        return held("This looks backside, so it may not fit this modality.");
      }
      if (observation.stance !== "frontside") return unsure(themeSlug, "We could not tell frontside from backside.");
      return null;
    case "backside-lines":
    case "big-backside-lines":
    case "pool-backside-lines":
      if (observation.stance === "frontside") {
        return held("This looks frontside, so it may not fit this modality.");
      }
      if (observation.stance !== "backside") return unsure(themeSlug, "We could not tell frontside from backside.");
      return null;
    case "beach-break":
    case "overhead-beach-break":
      return null;
    default:
      return unsure(themeSlug, "This title could not be checked.");
  }
}
