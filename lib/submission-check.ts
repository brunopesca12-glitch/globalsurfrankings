import {
  ALREADY_ENTERED_MESSAGE,
  DUPLICATE_MESSAGE,
  UNSURE_REPEAT_NOTE,
  UNSURE_REPEAT_NOTE_PT,
  WITHHELD_FOOTAGE_MESSAGE,
  findDuplicate,
  type KnownWave,
} from "@/lib/duplicates";
import type { DenseHashes } from "@/lib/wave-match";
import { DECLARATION_EN, DECLARATION_PT, DECLARATION_REQUIRED, DECLARATION_REQUIRED_PT } from "@/lib/entry-confirmations";
import {
  CUT_OFF_ALERT,
  CUT_OFF_SUBMITTED_NOTE,
  judgeModality,
  MAYBE_CUT_OFF_NOTE,
  MAYBE_OFF_WATER_NOTE,
  MAYBE_SCENE_CHANGE_NOTE,
  SAME_SURFER_NOTE,
  type WaveObservation,
} from "@/lib/modality";
import { joinRefusalReasons } from "@/lib/refusal-reasons";
import { hashesComplete } from "@/lib/wave-fingerprint";

/** The exact statement stored on the entry. The Portuguese line is UNPUBLISHED_ATTESTATION_PT. */
export const UNPUBLISHED_ATTESTATION = DECLARATION_EN;
export const UNPUBLISHED_ATTESTATION_PT = DECLARATION_PT;

export const ATTESTATION_REQUIRED = DECLARATION_REQUIRED;
export const ATTESTATION_REQUIRED_PT = DECLARATION_REQUIRED_PT;

export type ReviewStatusName = "CLEAR" | "PENDING_REVIEW";
export type ModalityCheckName = "FIT" | "UNCERTAIN" | "UNAVAILABLE";
export type ReviewPriorityName = "LOW" | "NORMAL";

export type SubmissionDecision =
  | { ok: false; error: string; goTo?: string; cutOff?: boolean }
  | {
      ok: true;
      reviewStatus: ReviewStatusName;
      modalityCheck: ModalityCheckName;
      modalityNote: string;
      reviewPriority: ReviewPriorityName;
      contentSha256: string | null;
      publicSha256: string | null;
      frameHashes: string[];
      attestationText: string;
    };

export function attestationGiven(value: FormDataEntryValue | string | null | undefined): boolean {
  return value === "on" || value === "yes" || value === "true";
}

const LINK_NOTE =
  "This link could not be opened as a video file, so it was not checked automatically. It is in, and the desk will review it.";
const SAMPLE_NOTE =
  "We could not sample frames from this video, so a person will check that it is original and in the right title. It is in.";
const NO_VISION_NOTE =
  "Your wave is in, and the desk will review it.";
const VISION_FAILED_NOTE = "Pending review. The desk will check that this wave fits the title.";

/**
 * Originality, the submission declaration, and the title reading.
 * `frameHashes` null means sampling failed. An empty list means there were no frames.
 */
export function decideSubmission(input: {
  attested: boolean;
  themeSlug: string;
  videoUrl: string | null;
  contentSha256: string | null;
  publicSha256?: string | null;
  frameHashes: readonly string[] | null;
  /** Every frame, both orientations. Matched against the stored waves in any modality. */
  dense?: DenseHashes | null;
  readable: boolean;
  known: readonly KnownWave[];
  observation: WaveObservation | null;
  visionConfigured: boolean;
  locale?: "en" | "pt";
  /** Kept for older callers. Under-18 waves use the same technical checks. */
  minorHold?: boolean;
  /** Surfer chose Submit anyway after the cut-off alert. */
  submitDespiteCutoff?: boolean;
  /** Profile already has reference frames, so a glaring mismatch can be flagged. */
  hasReferences?: boolean;
}): SubmissionDecision {
  if (!input.attested) {
    return {
      ok: false,
      error: input.locale === "pt" ? ATTESTATION_REQUIRED_PT : ATTESTATION_REQUIRED,
    };
  }

  const duplicate = findDuplicate({
    contentSha256: input.contentSha256,
    publicSha256: input.publicSha256,
    frameHashes: input.frameHashes,
    dense: input.dense,
    videoUrl: input.videoUrl,
    known: input.known,
  });
  if (duplicate && duplicate.kind !== "unsure") {
    if (duplicate.kind === "withheld") {
      return { ok: false, error: WITHHELD_FOOTAGE_MESSAGE[input.locale === "pt" ? "pt" : "en"] };
    }
    return {
      ok: false,
      error:
        input.locale === "pt"
          ? {
              exact: ALREADY_ENTERED_MESSAGE.pt,
              near: ALREADY_ENTERED_MESSAGE.pt,
              link: "Este link já está inscrito em outra modalidade.",
            }[duplicate.kind]
          : DUPLICATE_MESSAGE[duplicate.kind],
    };
  }

  const base = {
    contentSha256: input.contentSha256,
    publicSha256: input.publicSha256 ?? null,
    frameHashes: input.frameHashes ? [...input.frameHashes] : [],
    attestationText: input.locale === "pt" ? UNPUBLISHED_ATTESTATION_PT : UNPUBLISHED_ATTESTATION,
    reviewPriority: "NORMAL" as ReviewPriorityName,
  };

  // Probably a wave that is already entered, not sure enough to refuse: the desk looks first.
  if (duplicate?.kind === "unsure") {
    return {
      ok: true,
      reviewStatus: "PENDING_REVIEW",
      modalityCheck: "UNAVAILABLE",
      modalityNote: UNSURE_REPEAT_NOTE,
      ...base,
      reviewPriority: "NORMAL",
    };
  }

  if (!input.readable) {
    return {
      ok: true,
      reviewStatus: "PENDING_REVIEW",
      modalityCheck: "UNAVAILABLE",
      modalityNote: LINK_NOTE,
      ...base,
    };
  }

  if (input.frameHashes == null || !hashesComplete(input.frameHashes)) {
    return {
      ok: true,
      reviewStatus: "PENDING_REVIEW",
      modalityCheck: "UNAVAILABLE",
      modalityNote: SAMPLE_NOTE,
      ...base,
    };
  }

  if (!input.visionConfigured) {
    return {
      ok: true,
      reviewStatus: "PENDING_REVIEW",
      modalityCheck: "UNAVAILABLE",
      modalityNote: NO_VISION_NOTE,
      ...base,
    };
  }

  if (!input.observation) {
    return {
      ok: true,
      reviewStatus: "PENDING_REVIEW",
      modalityCheck: "UNCERTAIN",
      modalityNote: VISION_FAILED_NOTE,
      ...base,
    };
  }

  const modality = judgeModality(input.themeSlug, input.observation);
  if (modality.outcome === "refused") {
    return {
      ok: false,
      error: input.locale === "pt" ? modality.notePt : modality.note,
      ...(modality.goTo ? { goTo: modality.goTo } : {}),
    };
  }
  if (modality.outcome === "cutoff") {
    const cutOffText = input.locale === "pt" ? CUT_OFF_ALERT.pt : CUT_OFF_ALERT.en;
    const refusalText = modality.refusal
      ? input.locale === "pt"
        ? modality.refusal.notePt
        : modality.refusal.note
      : null;
    if (!input.submitDespiteCutoff) {
      return {
        ok: false,
        cutOff: true,
        error: refusalText ? joinRefusalReasons([cutOffText, refusalText]) : cutOffText,
        ...(modality.refusal?.goTo ? { goTo: modality.refusal.goTo } : {}),
      };
    }
    // Submit anyway covers the cut-off alert only. A clear wrong-modality reading is still refused.
    if (modality.refusal) {
      return {
        ok: false,
        error: refusalText ?? modality.refusal.note,
        ...(modality.refusal.goTo ? { goTo: modality.refusal.goTo } : {}),
      };
    }
    return {
      ok: true,
      reviewStatus: "PENDING_REVIEW",
      modalityCheck: "UNCERTAIN",
      modalityNote: CUT_OFF_SUBMITTED_NOTE,
      ...base,
    };
  }
  if (
    input.hasReferences &&
    (input.observation.referenceStance === "no" ||
      input.observation.referenceBuild === "no" ||
      input.observation.profileFit === "no")
  ) {
    return {
      ok: true,
      reviewStatus: "PENDING_REVIEW",
      modalityCheck: "UNCERTAIN",
      modalityNote: SAME_SURFER_NOTE,
      ...base,
    };
  }
  if (modality.outcome === "unfit") {
    return {
      ok: true,
      reviewStatus: "PENDING_REVIEW",
      modalityCheck: "UNCERTAIN",
      modalityNote: modality.note,
      ...base,
    };
  }
  if (modality.outcome === "uncertain") {
    return {
      ok: true,
      reviewStatus: "PENDING_REVIEW",
      modalityCheck: "UNCERTAIN",
      modalityNote: modality.note,
      ...base,
    };
  }
  return {
    ok: true,
    reviewStatus: "CLEAR",
    modalityCheck: "FIT",
    modalityNote: modality.note,
    ...base,
  };
}

const NOTE_PT: Record<string, string> = {
  [UNSURE_REPEAT_NOTE]: UNSURE_REPEAT_NOTE_PT,
  [LINK_NOTE]:
    "Este link não pôde ser aberto como arquivo de vídeo, então não foi conferido automaticamente. Entrou, e a mesa vai revisar.",
  [SAMPLE_NOTE]:
    "Não conseguimos amostrar rankings deste vídeo, então uma pessoa vai conferir se é original e se cabe no título. Entrou.",
  [NO_VISION_NOTE]:
    "Sua onda entrou, e a mesa vai revisar.",
  [VISION_FAILED_NOTE]: "Pendente de revisão. A mesa vai conferir se esta onda cabe no título.",
  "This looks like a pool wave. Pool waves belong in a Pool modality. It is in, and the desk will review it.":
    "Isto parece uma onda de piscina. Ondas de piscina ficam em uma modalidade de piscina. Entrou, e a mesa vai revisar.",
  "This looks like an ocean wave. A Pool modality takes waves ridden in a pool. It is in, and the desk will review it.":
    "Isto parece uma onda de oceano. Uma modalidade de piscina recebe ondas surfadas numa piscina. Entrou, e a mesa vai revisar.",
  "We could not see a pool wave. It is in a Pool modality, and the desk will review it.":
    "Não deu para ver uma onda de piscina. Entrou em uma modalidade de piscina, e a mesa vai revisar.",
  [MAYBE_OFF_WATER_NOTE]:
    "Este clipe pode ter cenas fora da água. Entrou, e a mesa vai conferir.",
  [MAYBE_SCENE_CHANGE_NOTE]:
    "Este clipe pode mudar de cena (uma segunda onda ou um corte). Entrou, e a mesa vai conferir.",
  [MAYBE_CUT_OFF_NOTE]:
    "O último instante deste clipe ainda parece mostrar a onda em andamento. Entrou, e a mesa vai conferir se a onda está completa.",
  [CUT_OFF_SUBMITTED_NOTE]: "O surfista enviou mesmo assim depois do alerta de corte. A mesa vai revisar.",
  [SAME_SURFER_NOTE]:
    "A conferência automática encontrou uma diferença gritante em relação a este perfil. Ficou retida para a mesa revisar.",
  "No tube shows in this clip, so it may not fit this modality.":
    "Não aparece um tubo neste clipe, então pode não caber nesta modalidade.",
  "No aerial shows in this clip, so it may not fit this modality.":
    "Não aparece um aéreo neste clipe, então pode não caber nesta modalidade.",
  "This wave is small for Big Wave Paddle-In.": "Esta onda é pequena para Onda Grande Remada.",
  "This does not look paddle-in. Big Wave Paddle-In does not take a tow-in.":
    "Isto não parece remada. Onda Grande Remada não aceita reboque.",
  "This wave is large for Small Beach Break.": "Esta onda é grande para Beach Break Pequeno.",
  "This looks backside, so it may not fit Frontside Lines.":
    "Isto parece backside, então pode não caber em Linhas de Frontside.",
  "This looks frontside, so it may not fit Backside Lines.":
    "Isto parece frontside, então pode não caber em Linhas de Backside.",
  "The public copy could not be stripped of file metadata. The original stays private until a clean file is published.":
    "A cópia pública não pôde ser limpa dos metadados do arquivo. O original fica privado até um arquivo limpo ser publicado.",
  "No capture date in file metadata — athlete attested current season":
    "O arquivo não tinha data de captura — o atleta declarou a temporada corrente.",
  "The file had no capture date. The desk will check that it belongs to this season.":
    "O arquivo não tinha data de captura. A mesa vai conferir se pertence a esta temporada.",
};

const FIT_NOTE = /^This wave fits (.+)\.$/;

/** Details that unsure() stores in front of "It is in <title>, and the desk will review it." */
const UNSURE_DETAIL_PT: Record<string, string> = {
  "We could not tell an ocean wave from a pool wave.": "Não deu para distinguir uma onda de oceano de uma onda de piscina.",
  "We could not see a tube.": "Não deu para ver um tubo.",
  "We could not see an aerial.": "Não deu para ver um aéreo.",
  "This does not clearly look like a big wave.": "Isto não parece claramente uma onda grande.",
  "We could not see a paddle-in takeoff.": "Não deu para ver uma entrada remada.",
  "This may be above waist-high.": "Isto pode estar acima da altura da cintura.",
  "We could not tell frontside from backside.": "Não deu para distinguir frontside de backside.",
  "We could not see a pool wave.": "Não deu para ver uma onda de piscina.",
  "This title could not be checked.": "Não deu para conferir este título.",
};

const UNSURE_NOTE = /^(.*) It is in (.+), and the desk will review it\.$/;

/**
 * Stored modality notes are English. Portuguese screens translate the known sentences,
 * including "This wave fits <title>." The title stays the English modality name.
 */
export function shownNote(note: string, locale: "en" | "pt" = "en"): string {
  if (locale !== "pt") return note;
  const known = NOTE_PT[note];
  if (known) return known;
  const fit = FIT_NOTE.exec(note);
  if (fit) return `Esta onda se encaixa em ${fit[1]}.`;
  const unsure = UNSURE_NOTE.exec(note);
  if (unsure) {
    const detail = UNSURE_DETAIL_PT[unsure[1] ?? ""];
    if (detail) return `${detail} Entrou em ${unsure[2]}, e a mesa vai revisar.`;
  }
  return note;
}

const TITLE_CHECK_UNSET = new Set<string>([NO_VISION_NOTE, NOTE_PT[NO_VISION_NOTE]!]);

/**
 * The desk note that the automatic title check is not configured.
 * Admins still see it. Everyone else does not.
 */
export function shownSubmissionNote(note: string, admin: boolean): string {
  if (!note) return "";
  if (admin) return note;
  if (TITLE_CHECK_UNSET.has(note)) return "";
  return note;
}

export function submissionStatus(
  entry: {
    reviewStatus: ReviewStatusName;
    modalityCheck: ModalityCheckName | null;
    modalityNote: string;
    contentSha256: string | null;
  },
  locale: "en" | "pt" = "en",
): { label: string; note: string } {
  const say = (en: string, pt: string) => (locale === "pt" ? pt : en);
  if (entry.reviewStatus === "PENDING_REVIEW") {
    const raw = entry.modalityNote.trim();
    const stale = raw.length === 0 || /title check did not finish/i.test(raw);
    return {
      label: say("Pending review", "Pendente de revisão"),
      note: stale ? say(VISION_FAILED_NOTE, NOTE_PT[VISION_FAILED_NOTE]!) : shownNote(raw, locale),
    };
  }
  if (entry.modalityCheck == null && entry.contentSha256 == null) {
    return { label: say("Entered", "Inscrita"), note: "" };
  }
  return { label: say("Checked", "Conferida"), note: shownNote(entry.modalityNote, locale) };
}
