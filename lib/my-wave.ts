import { envelopeCaption, envelopeDownloadName, envelopedMediaHref, isEnvelopedPath, type EnvelopeCaption } from "@/lib/envelope";

/**
 * My Waves (Bruno 10/12 11:01–11:12, ordem 12/12 parte B). Pure helpers, shared by the page and the tests.
 *
 * - From the moment the upload is cleared (reviewStatus CLEAR), the surfer sees the wave enveloped, as often as they like,
 *   with its status. The judges keep reading the original (app/judge/media/*), which never touches envelopedPath.
 * - SUBMITTED  = "Awaiting judges". PLACED = "Judged, ranked" (the only two states EntryStatus has).
 * - The owner downloads the enveloped file as soon as it exists, including before the wave is judged.
 *   While it is still rendering, the control waits instead of offering a dead link. Nothing is posted to Instagram.
 * - The envelope is rendered by the platform right after the clearance (lib/envelope-job.ts, Bruno 12/12 16:15).
 */

export type MyWaveStatusKind = "in-review" | "awaiting" | "ranked";

export function myWaveStatusKind(entry: { status: "SUBMITTED" | "PLACED"; reviewStatus: "CLEAR" | "PENDING_REVIEW" }): MyWaveStatusKind {
  if (entry.status === "PLACED") return "ranked";
  if (entry.reviewStatus === "PENDING_REVIEW") return "in-review";
  return "awaiting";
}

/** RASCUNHO: new copy for My Waves, until Bruno approves it. */
export function myWaveCopy(locale: "en" | "pt") {
  const pt = locale === "pt";
  return {
    status: {
      "in-review": pt ? "Em revisão" : "In review",
      awaiting: pt ? "Aguardando os juízes" : "Awaiting judges",
      ranked: pt ? "Julgada, ranqueada" : "Judged, ranked",
    } satisfies Record<MyWaveStatusKind, string>,
    inReviewNote: pt
      ? "A mesa confere sua onda. Ela aparece aqui, envelopada, assim que for liberada."
      : "The desk is checking your wave. It shows up here, enveloped, as soon as it is cleared.",
    watchLead: pt ? "Assista quantas vezes quiser." : "Watch it as many times as you like.",
    preparing: pt
      ? "Sua onda envelopada está sendo preparada. Ela aparece aqui em um ou dois minutos."
      : "Your enveloped wave is being prepared. It shows up here in a minute or two.",
    download: pt ? "BAIXAR / POSTAR" : "DOWNLOAD / POST",
    downloadHelp: pt
      ? "Baixe a onda envelopada e poste no seu Instagram. A GSR não posta por você."
      : "Download your enveloped wave and post it on your Instagram. GSR does not post for you.",
    downloadWaiting: pt
      ? "Seu arquivo envelopado está sendo preparado. O botão aparece aqui quando ele estiver pronto."
      : "Your enveloped file is being prepared. The button shows up here when it is ready.",
    judgesNote: pt
      ? "Os juízes veem o vídeo original, sem envelope."
      : "Judges see your original video, not the envelope.",
  };
}

export type MyWavePlayback =
  | { kind: "none" }
  /** The enveloped copy exists: it is what plays. */
  | { kind: "enveloped"; src: string; surfPoster: string }
  /** Cleared, and the platform is rendering the envelope (lib/envelope-job.ts). No CSS stand-in (Bruno 12/12 16:15). */
  | { kind: "preparing" };

/** What the owner's player plays. `original` is the entry's videoUrl (the owner may always open it). */
export function myWavePlayback(input: {
  entryId: string;
  original: string | null;
  envelopedPath: string | null | undefined;
  status: MyWaveStatusKind;
}): MyWavePlayback {
  if (input.status === "in-review") return { kind: "none" };
  if (isEnvelopedPath(input.envelopedPath)) {
    const original = input.original ?? "";
    return {
      kind: "enveloped",
      src: envelopedMediaHref(input.entryId),
      surfPoster: original ? `${original.split("#")[0]}#t=0.5` : "",
    };
  }
  return { kind: "preparing" };
}

export type MyWaveDownload = { kind: "waiting" } | { kind: "ready"; href: string; fileName: string };

/**
 * The owner may download their own enveloped wave before it is judged.
 * `status` is only the card label. A file that is not an enveloped path yet is still rendering:
 * the button stays off until that file exists.
 */
export function myWaveDownload(input: {
  entryId: string;
  slug: string;
  /** Kept so callers can pass the card status. It does not hide the file. */
  status: MyWaveStatusKind;
  envelopedPath: string | null | undefined;
}): MyWaveDownload {
  if (!isEnvelopedPath(input.envelopedPath)) return { kind: "waiting" };
  return {
    kind: "ready",
    href: envelopedMediaHref(input.entryId, true),
    fileName: envelopeDownloadName(input.slug, input.entryId),
  };
}

export function myWaveCaption(input: Parameters<typeof envelopeCaption>[0]): EnvelopeCaption {
  return envelopeCaption(input);
}
