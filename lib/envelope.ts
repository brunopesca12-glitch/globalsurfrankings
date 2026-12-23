import { editionLine } from "@/lib/panel";

/**
 * The GSR envelope (Constitution Art. 32): opening card, the wave with the GSR mark and a lower third,
 * closing card. It is rendered off the platform and stored next to the original, never over it.
 * Judges always see the raw original; the envelope is for the public pages and downloads.
 */
export const ENVELOPED_PREFIX = "enveloped/";

/**
 * Art. 32 timings used by the renderer, in seconds.
 * Cover and back cover stay fully readable for 1.5 s. The 0.3 s cross-fade is extra, so it does not eat that still time.
 */
export const ENVELOPE_READABLE_S = 1.5;
export const ENVELOPE_TIMING = {
  introS: ENVELOPE_READABLE_S + 0.3,
  outroS: ENVELOPE_READABLE_S + 0.3,
  crossfadeS: 0.3,
  lowerThirdInS: 0.6,
  lowerThirdOutS: 4.4,
} as const;

/** Filename mark of an envelope rendered with the current 1.5 s readable cards and Art. 32 design. */
export const ENVELOPE_MARK = "-read15";

/** Only a path under enveloped/ is served as an envelope. waves/ and entries/ stay the originals. */
export function isEnvelopedPath(path: string | null | undefined): path is string {
  if (typeof path !== "string") return false;
  if (!path.startsWith(ENVELOPED_PREFIX)) return false;
  if (path.includes("..") || path.includes("//") || path.includes("\\")) return false;
  return /^enveloped\/[A-Za-z0-9._-]+\.mp4$/.test(path);
}

/** True when the stored file was rendered with the current cover, back cover, and 1.5 s readable cards. */
export function envelopeIsCurrent(path: string | null | undefined): boolean {
  return isEnvelopedPath(path) && path.includes(ENVELOPE_MARK);
}

/** Pool Tube files store a finished cover decision only after a clear reading. */
export function envelopeCoverIsCurrent(path: string | null | undefined, themeSlug: string): boolean {
  if (!envelopeIsCurrent(path)) return false;
  if (themeSlug !== "pool-tube") return true;
  return typeof path === "string" && /-cv-(pool-tube|pool-frontside-lines|pool-backside-lines)(?:-|\.|$)/.test(path);
}

export type EnvelopeCaptionInput = {
  themeName: string;
  category: string;
  sex: string;
  displayName: string;
  spot: string | null;
};

export type EnvelopeCaption = {
  /** Opening card: modality · division. */
  title: string;
  /** Line 1: modality · division, upper case. */
  tag: string;
  /** Line 2: the athlete's display name, as stored. */
  name: string;
  /** Line 3: where the wave was surfed, as entered at submission. Empty when none was stored. */
  spot: string;
};

/** Lower-third lines for one entry, built only from its database row. */
export function envelopeCaption(input: EnvelopeCaptionInput): EnvelopeCaption {
  const title = `${input.themeName} · ${editionLine(input.category, input.sex)}`;
  return { title, tag: title.toUpperCase(), name: input.displayName.trim(), spot: (input.spot ?? "").trim() };
}

/** File name offered by the download button. */
export function envelopeDownloadName(slug: string, entryId: string): string {
  const clean = (value: string) => value.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  return `gsr-${clean(slug) || "wave"}-${clean(entryId)}.mp4`;
}

export function envelopedMediaHref(entryId: string, download = false): string {
  return `/media/entries/${encodeURIComponent(entryId)}/enveloped${download ? "?download=1" : ""}`;
}

/** "Where the wave was surfed" — the wave's spot, not where the athlete is from. */
export const SPOT_MAX_LENGTH = 80;

export function readSpot(raw: unknown): { ok: true; spot: string } | { ok: false } {
  const spot = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, SPOT_MAX_LENGTH) : "";
  return spot.length >= 2 ? { ok: true, spot } : { ok: false };
}

export function spotCopy(locale: string) {
  return locale === "pt"
    ? {
        label: "Onde a onda foi surfada",
        hint: "O pico ou a piscina onde a onda foi surfada, não de onde você é.",
        missing: "Diga onde a onda foi surfada.",
      }
    : {
        label: "Where the wave was surfed",
        hint: "The break or pool where you rode this wave, not where you are from.",
        missing: "Say where the wave was surfed.",
      };
}

export function envelopeCopy(locale: string) {
  return locale === "pt" ? { download: "Baixar vídeo" } : { download: "Download video" };
}

/**
 * Public pages (Bruno 08/12 20:45): the video that plays is the enveloped copy; the thumbnail is a surf frame
 * of the original, never the envelope opening card. `original` is what the page played before the envelope.
 */
export function publicPlayback(
  entryId: string,
  enveloped: boolean,
  original: string | null,
  allowOriginal = true,
): {
  src: string | null;
  posterFrame: string | null;
  enveloped: boolean;
} {
  if (enveloped) {
    return {
      src: envelopedMediaHref(entryId),
      posterFrame: original ? surfFrameSrc(original) : null,
      enveloped: true,
    };
  }
  if (!allowOriginal) return { src: null, posterFrame: null, enveloped: false };
  return { src: original, posterFrame: null, enveloped: false };
}

/** The original, paused a little in, so a browser without a stored poster still paints a surf frame, not the intro card. */
export function surfFrameSrc(original: string): string {
  return `${original.split("#")[0]}#t=${SURF_FRAME_S}`;
}

export const SURF_FRAME_S = 0.5;

/** Output time where the wave starts: intro (1.5 s readable + 0.3 s cross-fade). */
export const WAVE_START_S = ENVELOPE_TIMING.introS;
/** Output time where the closing card starts: duration - outro + crossfade. */
export const OUTRO_S = ENVELOPE_TIMING.outroS;
export const CROSSFADE_S = ENVELOPE_TIMING.crossfadeS;

/** Next currentTime for a platform player of the enveloped copy, or null when no change is needed. */
export function skipEnvelopeCards(currentTime: number, duration: number): number | null {
  if (currentTime < WAVE_START_S - 0.05) return WAVE_START_S;
  const outroStart = duration - OUTRO_S + CROSSFADE_S;
  if (Number.isFinite(duration) && duration > WAVE_START_S + OUTRO_S && currentTime >= outroStart) return WAVE_START_S;
  return null;
}

