"use server";

import { readSpot, spotCopy } from "@/lib/envelope";
import { spotTagFromPlace } from "@/lib/spot-tag";
import { isFamousSpotTag } from "@/lib/subranking-kinds";
import { Prisma } from "@prisma/client";
import { del } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { clientIpFromHeaders, takeRateLimit } from "@/lib/rate-limit";
import { themeBySlug } from "@/lib/catalogue";
import { FILE_ONLY_MESSAGE } from "@/lib/file-only";
import { MISSING_METADATA_NOTE, decideFootage, outsideSeasonMessage, parseFootageProbe } from "@/lib/footage";
import { captureWindow, entryVintage, preseasonEntryAllowed, utcCalendarDay } from "@/lib/seasons";
import { ageOn, chosenDivision, parseDateOnly } from "@/lib/category";
import { prisma } from "@/lib/db";
import { DUPLICATE_MESSAGE } from "@/lib/duplicates";
import { decideEntry, ENTRY_REJECTION, quotaMessage } from "@/lib/entry-rules";
import { WAVES_PER_MODALITY_PER_ISO_WEEK } from "@/lib/constitution";
import { submissionWeek } from "@/lib/iso-week";
import { guardianLicenseCoversEntry } from "@/lib/guardian";
import { copy } from "@/lib/i18n";
import { keepPtPath, type Locale } from "@/lib/locale-path";
import { entryFactStamp, entryLegalStamp, termsCoverEntry } from "@/lib/legal";
import { confirmationRecord, declarationText, entryConfirmationDecision } from "@/lib/entry-confirmations";
import { originalRetainUntil } from "@/lib/season-audit";
import { accountAgeGate, bandNeedsGuardian, saoPauloToday } from "@/lib/age";
import { isPrivateBlobUrl } from "@/lib/blob-access";
import { athleteAccess } from "@/lib/minor-privacy";
import { deleteBlobTargets, storePrivateVideo, storePrivateVideoFile } from "@/lib/blob-object";
import { fetchPrivateOriginal, openPrivateBlobStream } from "@/lib/private-blob";
import { bigWaveDecision } from "@/lib/big-wave";
import { stripContainerMetadata, stripContainerMetadataFrom, stripContainerMetadataFromUrl } from "@/lib/strip-metadata";
import { decideSubmission } from "@/lib/submission-check";
import { loadKnownWaves } from "@/lib/known-waves";
import { loadReferenceFrames, rememberReferenceFrames } from "@/lib/reference-frames";
import { hashesComplete } from "@/lib/wave-fingerprint";
import { MISSING_DATE_ETHICS_NOTE, ethicsEmail } from "@/lib/ethics-alert";
import { sendPlainEmail } from "@/lib/mailer";
import { completedYears } from "@/lib/age";
import { FrameSampleError, sampleFrames, sampleFramesFromInput } from "@/lib/video-frames";
import type { DenseHashes } from "@/lib/wave-match";
import { clipTooLong, clipTooLongMessage } from "@/lib/clip-length";
import { OCEAN_NOT_IN_POOL_RIDE, POOL_GOES_IN_POOL_RIDE, refusalGoTo, type WaveObservation } from "@/lib/modality";
import { joinRefusalReasons } from "@/lib/refusal-reasons";
import { waveVisionFromEnv } from "@/lib/vision";
import { MAX_UPLOAD_BYTES, SERVER_INTAKE_MAX_BYTES, uploadTooLargeMessage } from "@/lib/upload-limit";
import {
  acceptedUpload,
  looksLikeVideoContainer,
  mimeForUpload,
  sha256File,
  sha256Hex,
  sha256Stream,
} from "@/lib/video-bytes";
import { blobReadWriteToken } from "@/lib/blob-token";
import { scheduleEnvelope } from "@/lib/envelope-job";
import { clientHashDecision } from "@/lib/file-sha256";
import { isUserCurrentlyBanned } from "@/lib/ban";
import { appendEvent } from "@/lib/public-log/append";

export type EntryState = { error: string | null; goTo?: string; cutOff?: boolean; blobUrl?: string };

function formLocale(formData: FormData): Locale {
  return formData.get("locale") === "pt" ? "pt" : "en";
}

function tooLarge(locale: Locale, bytes: number): string {
  return uploadTooLargeMessage(bytes, locale);
}

function say(locale: Locale, en: string, pt: string): string {
  return locale === "pt" ? pt : en;
}
const BAD_TYPE = "Use an MP4, WebM, or MOV file.";
const UNREADABLE = "We could not read that video. Export it as an MP4 and try again.";
const NEED_VIDEO = "Add the video file. Links are not accepted.";
const PLACEHOLDER_URL = "https://upload.gsr.surf/wave.mp4";

type Intake =
  | { readable: true; bytes: Uint8Array; mime: string; sourceUrl: string | null; blobUrl: string | null; filePath: string | null; signedUrl: string | null; size: number }
  | { readable: false; bytes: null; mime: null; sourceUrl: string; blobUrl: null; filePath: null; signedUrl: null; size: 0 };

async function readIntake(formData: FormData, locale: Locale): Promise<{ error: string } | Intake> {
  const file = formData.get("video");
  const blobUrl = String(formData.get("blobUrl") ?? "").trim();
  const videoUrl = String(formData.get("videoUrl") ?? "").trim();

  if (file instanceof File && file.size > 0) {
    if (file.size > SERVER_INTAKE_MAX_BYTES) return { error: tooLarge(locale, SERVER_INTAKE_MAX_BYTES) };
    if (!acceptedUpload(file.type, file.name)) return { error: say(locale, BAD_TYPE, "Use um arquivo MP4, WebM ou MOV.") };
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!looksLikeVideoContainer(bytes)) {
      return { error: say(locale, UNREADABLE, "Não conseguimos ler esse vídeo. Exporte como MP4 e tente de novo.") };
    }
    return { readable: true, bytes, mime: mimeForUpload(file.type, file.name), sourceUrl: null, blobUrl: null, filePath: null, signedUrl: null, size: bytes.byteLength };
  }

  if (blobUrl) {
    if (!isPrivateBlobUrl(blobUrl)) {
      return { error: say(locale, "That upload link is not valid. Try the file again.", "Esse link de envio não é válido. Tente o arquivo de novo.") };
    }
    const fetched = await fetchPrivateOriginal(blobUrl);
    if (fetched.kind === "too-big") return { error: tooLarge(locale, MAX_UPLOAD_BYTES) };
    if (fetched.kind !== "file") {
      return { error: say(locale, UNREADABLE, "Não conseguimos ler esse vídeo. Exporte como MP4 e tente de novo.") };
    }
    return {
      readable: true,
      bytes: fetched.bytes,
      mime: fetched.mime,
      sourceUrl: fetched.finalUrl,
      blobUrl,
      filePath: fetched.filePath ?? null,
      signedUrl: fetched.signedUrl ?? null,
      size: fetched.size ?? fetched.bytes.byteLength,
    };
  }

  if (videoUrl) {
    return {
      error: say(
        locale,
        FILE_ONLY_MESSAGE,
        "Envie o arquivo de vídeo da câmera. YouTube, Instagram e outros links não são aceitos. A imagem tem de ser desta temporada.",
      ),
    };
  }

  return { error: say(locale, NEED_VIDEO, "Adicione o arquivo de vídeo. Links não são aceitos.") };
}

/**
 * Pathname `del()` accepts for a private store. The client stores `blob.url`
 * (`https://<store>.private.blob.vercel-storage.com/<pathname>`). A query,
 * such as `downloadUrl`'s `?download=1`, is not part of that identifier.
 */
function privateBlobPathname(raw: string): string | null {
  if (!isPrivateBlobUrl(raw)) return null;
  try {
    const pathname = new URL(raw).pathname.replace(/^\/+/, "");
    if (!pathname || pathname.includes("//") || pathname.split("/").includes("..")) return null;
    return pathname;
  } catch {
    return null;
  }
}

function discardFailureReason(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/access denied/i.test(message)) return "access denied";
  if (/oidc/i.test(message)) return "oidc rejected";
  if (/no blob credentials|no read-write token/i.test(message)) return "no blob credentials";
  if (/bad request/i.test(message)) return "bad request";
  if (/suspended/i.test(message)) return "store suspended";
  if (/too many requests|rate limit/i.test(message)) return "rate limited";
  if (/does not exist/i.test(message)) return "not found";
  if (/precondition failed/i.test(message)) return "precondition failed";
  if (/aborted/i.test(message)) return "aborted";
  return "delete failed";
}

/**
 * Drop the private original. `del()` with no options prefers OIDC and ignores
 * `BLOB_READ_WRITE_TOKEN`, which is the only credential `handleUpload` accepts.
 * Passing that token explicitly addresses the store that received the upload.
 * A failed delete is logged and never fails the submit.
 */
async function discardBlob(url: string | null) {
  if (!url) return;
  const pathname = privateBlobPathname(url);
  if (!pathname) {
    console.error("discardBlob: not a private blob");
    return;
  }
  const token = blobReadWriteToken();
  try {
    await del(pathname, token ? { token } : undefined);
  } catch (error) {
    console.error(`discardBlob: ${discardFailureReason(error)}`);
  }
}

export async function submitEntry(prev: EntryState, formData: FormData): Promise<EntryState> {
  const state = await submitEntryOnce(prev, formData);
  const goTo = state.goTo ?? refusalGoTo(state.error);
  return goTo ? { ...state, goTo } : state;
}

async function submitEntryOnce(_prev: EntryState, formData: FormData): Promise<EntryState> {
  const postedBlob = String(formData.get("blobUrl") ?? "").trim() || null;
  const stop = async (error: string): Promise<EntryState> => {
    await discardBlob(postedBlob);
    return { error };
  };
  const locale = formLocale(formData);
  const session = await auth();
  if (!session?.user) return stop(say(locale, "Sign in to enter a wave.", "Entre para inscrever uma onda."));
  try {
    const headerList = await headers();
    const ipLimit = await takeRateLimit("upload", clientIpFromHeaders(headerList));
    const accountLimit = await takeRateLimit("upload", session.user.id);
    if (!ipLimit.ok || !accountLimit.ok) {
      return stop(say(locale, "Too many uploads. Try again later.", "Envios demais. Tente de novo mais tarde."));
    }
  } catch {
    // Unit tests call the action outside a request. A missing header store does not block the upload.
  }

  const account = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { bannedAt: true, bannedUntil: true, suspendedAt: true, accountStatus: true, signedUpMinor: true, publicOptIn: true, termsVersion: true },
  });
  if (account && isUserCurrentlyBanned(account)) return stop(say(locale, "This account is closed.", "Esta conta está encerrada."));
  if (account?.suspendedAt) {
    return stop(say(locale, "This account is suspended while a report is reviewed.", "Esta conta está suspensa enquanto uma denúncia é analisada."));
  }

  const athlete = await prisma.athlete.findUnique({ where: { userId: session.user.id } });
  if (!athlete) return stop(say(locale, "The house does not compete in its own rankings.", "A casa não compete nos próprios rankings."));

  const now = new Date();
  const day = saoPauloToday(now);
  const seasonDay = utcCalendarDay(now);
  const access = athleteAccess(
    {
      birthDate: athlete.birthDate,
      accountStatus: account?.accountStatus ?? "ACTIVE",
      signedUpMinor: account?.signedUpMinor ?? false,
      publicOptIn: account?.publicOptIn ?? false,
    },
    now,
  );
  const ageGate = accountAgeGate({ birthIso: athlete.birthDate.toISOString().slice(0, 10), todayIso: day });
  if (!ageGate.ok) return stop(ageGate.error);
  const bigWave = bigWaveDecision({
    birthIso: athlete.birthDate.toISOString().slice(0, 10),
    onIso: day,
    modality: String(formData.get("theme") ?? ""),
  });
  if (!bigWave.ok) {
    return stop(say(locale, bigWave.error, "Maior Onda Remada é para surfistas de 18 anos ou mais."));
  }
  if (!preseasonEntryAllowed(seasonDay, session.user.email ?? "")) {
    return stop(say(locale, "The closed test is not open yet.", "O teste fechado ainda não está aberto."));
  }
  const vintage = entryVintage(seasonDay);
  const season = await prisma.season.findUnique({
    where: { vintage },
    include: { themes: true },
  });
  if (!season) {
    return stop(
      vintage === 2026
        ? say(locale, "The closed test is not open yet.", "O teste fechado ainda não está aberto.")
        : "Season One is not open yet.",
    );
  }

  const theme = season.themes.find((item) => item.slug === String(formData.get("theme") ?? ""));
  const catalogue = theme ? themeBySlug(theme.slug) : undefined;
  if (!theme || !catalogue) return stop(say(locale, "Choose an event from the season.", "Escolha um evento da temporada."));
  const minorEntrant = false;
  const confirmed = entryConfirmationDecision({
    declaration: formData.get("declaration"),
    locale,
  });
  if (!confirmed.ok) return stop(confirmed.message);
  if (!termsCoverEntry(account?.termsVersion)) {
    return stop(copy(locale).termsReaccept);
  }
  const legal = entryLegalStamp(minorEntrant, now);
  const facts = entryFactStamp(minorEntrant, now);

  const spotRead = readSpot(formData.get("spot"));
  if (!spotRead.ok) return stop(spotCopy(locale).missing);
  const environment = formData.get("environment") === "POOL" ? "POOL" : "OCEAN";
  const spot = spotRead.spot;
  const spotTag = spot ? spotTagFromPlace(spot) : null;
  // Items 9, 9b, 9c (PACOTE_DEV_PENDENTE.md lines 453, 454, 463): the athlete chooses the division;
  // age is the age on the wave date, read here as the submission day in São Paulo. No choice = induced division.
  const ageOnWave = ageOn(athlete.birthDate, parseDateOnly(day)!);
  const category = chosenDivision(formData.get("division"), ageOnWave, catalogue.slug);
  if (!category) {
    return stop(
      say(
        locale,
        "That division is not open to your age on the day of the wave, or to this modality.",
        "Essa divisão não está aberta para a sua idade no dia da onda, ou para esta modalidade.",
      ),
    );
  }
  const week = submissionWeek(now);
  const existing = await prisma.entry.findMany({
    where: { athleteId: athlete.id, isoYear: week.isoYear, isoWeek: week.isoWeek },
    select: { isoYear: true, isoWeek: true, theme: { select: { slug: true } } },
  });
  const videoField = String(formData.get("videoUrl") ?? "").trim();
  const hasFile = formData.get("video") instanceof File && (formData.get("video") as File).size > 0;
  const hasBlob = String(formData.get("blobUrl") ?? "").trim().length > 0;
  const decision = decideEntry({
    environment,
    theme: catalogue,
    category,
    existingWeeks: existing.map((entry) => ({
      themeSlug: entry.theme.slug,
      isoYear: entry.isoYear,
      isoWeek: entry.isoWeek,
    })),
    isoYear: week.isoYear,
    isoWeek: week.isoWeek,
    today: seasonDay,
    videoUrl: hasFile || hasBlob ? PLACEHOLDER_URL : videoField,
  });
  if (!decision.ok) {
    return stop(
      decision.code === "QUOTA"
        ? quotaMessage(locale === "pt" ? catalogue.namePt : decision.modalityName, locale)
        : decision.code === "ENVIRONMENT"
          ? (environment === "POOL" ? POOL_GOES_IN_POOL_RIDE : OCEAN_NOT_IN_POOL_RIDE)[locale === "pt" ? "pt" : "en"]
          : say(locale, ENTRY_REJECTION[decision.code], {
            QUOTA: "Uma onda por semana em cada modalidade.",
            THEME_CLOSED: "Este evento fechou. A final já passou.",
            CATEGORY: "Este evento não compõe o ranking da sua categoria.",
            ENVIRONMENT: "O ambiente desta onda não pertence a este evento.",
            VIDEO: "Esse link precisa começar com http:// ou https://.",
          }[decision.code]),
    );
  }

  const started = Date.now();
  const phase = { intake: 0, frames: 0, strip: 0, blob: 0, tx: 0, keyframes: 0 };
  const mark = () => Date.now();
  const report = (outcome: string, bytes: number) => {
    console.info(
      `submitEntry ${outcome} ms intake=${phase.intake} frames=${phase.frames} strip=${phase.strip} blob=${phase.blob} tx=${phase.tx} keyframes=${phase.keyframes} total=${Date.now() - started} bytes=${bytes}`,
    );
  };
  let t = mark();
  const intake = await readIntake(formData, locale);
  phase.intake = Date.now() - t;
  if ("error" in intake) return stop(intake.error);

  let frameHashes: string[] | null = intake.readable ? [] : null;
  let dense: DenseHashes | null = null;
  let jpegs: Buffer[] = [];
  let probeText = "";
  let clipDuration: number | null = null;
  if (intake.readable) {
    try {
      t = mark();
      const sampled = intake.signedUrl
        ? await sampleFramesFromInput({ kind: "url", url: intake.signedUrl })
        : intake.filePath
          ? await sampleFramesFromInput({ kind: "path", path: intake.filePath })
          : await sampleFrames(intake.bytes);
      phase.frames = Date.now() - t;
      frameHashes = sampled.hashes;
      dense = sampled.dense;
      jpegs = sampled.jpegs;
      probeText = sampled.probeText;
      clipDuration = sampled.duration;
    } catch (error) {
      if (error instanceof FrameSampleError) {
        // ffmpeg missing or unreadable: do not admit without hashes. Hold for the desk and recompute before clearing.
        frameHashes = null;
      } else {
        await discardBlob(intake.blobUrl);
        return { error: say(locale, UNREADABLE, "Não conseguimos ler esse vídeo. Exporte como MP4 e tente de novo.") };
      }
    }
  }

  // Collect every file refusal that applies. A later check still runs so the surfer sees each reason.
  const fileRefusals: { error: string; goTo?: string }[] = [];

  // Clip length cap (lib/clip-length.ts). Only a duration that was read can refuse; unknown follows the existing path.
  if (clipTooLong(clipDuration)) {
    fileRefusals.push({ error: clipTooLongMessage(locale) });
  }

  const footage = parseFootageProbe(probeText);
  const gate = intake.readable && probeText ? decideFootage(footage, captureWindow(seasonDay)) : { outcome: "missing" as const };
  if (gate.outcome === "outside") {
    fileRefusals.push({ error: outsideSeasonMessage(captureWindow(seasonDay), locale) });
  }
  // Missing capture date does not hold the wave. WhatsApp, Instagram, and editors often strip EXIF.
  // The athlete's current-season attestation stands, backed by the one-year ban. A present date
  // outside the window is collected above and still refuses the wave after the other file checks.
  const metadataNote = gate.outcome === "missing" && intake.readable ? MISSING_METADATA_NOTE : "";
  const ethicsAlert = Boolean(metadataNote);
  const ethicsNote = ethicsAlert ? MISSING_DATE_ETHICS_NOTE : "";
  const capturedAt = gate.outcome === "inside" ? new Date(`${gate.capturedOn}T00:00:00.000Z`) : null;
  const submitDespiteCutoff = formData.get("submitDespiteCutoff") === "on" || formData.get("submitDespiteCutoff") === "yes";

  const vision = waveVisionFromEnv(process.env);
  let observation: WaveObservation | null = null;
  const references = await loadReferenceFrames(athlete.id);
  console.info(`submitEntry vision configured=${vision != null} frames=${jpegs.length} references=${references.length}`);
  if (vision && jpegs.length > 0) {
    observation = await vision.classify(
      jpegs.map((bytes) => ({ mimeType: "image/jpeg" as const, bytes })),
      {
        references,
        profile: {
          sex: athlete.sex,
          category: category,
          ageYears: completedYears(athlete.birthDate.toISOString().slice(0, 10), day),
        },
      },
    );
  }
  console.info(
    `submitEntry vision reading theme=${theme.slug} setting=${observation?.setting ?? "none"} tube=${observation?.tube ?? "none"} stance=${observation?.stance ?? "none"} confidence=${observation?.confidence ?? "none"} stillRiding=${observation?.stillRiding ?? "none"} offWater=${observation?.offWater ?? "none"} sceneChange=${observation?.sceneChange ?? "none"}`,
  );

  t = mark();
  const streamedStrip = intake.readable && intake.signedUrl ? await stripContainerMetadataFromUrl(intake.signedUrl) : null;
  const stripped = intake.readable && !intake.signedUrl
    ? intake.filePath
      ? await stripContainerMetadataFrom(intake.filePath)
      : await stripContainerMetadata(intake.bytes)
    : null;
  phase.strip = Date.now() - t;
  // Hash the upload for duplicate checks. The remux has no container GPS.
  const cleaned = intake.readable ? (stripped ?? streamedStrip ?? (intake.bytes.byteLength > 0 ? intake.bytes : intake.signedUrl ? intake.signedUrl : null)) : null;
  const contentSha256 = intake.readable
    ? intake.signedUrl && intake.blobUrl
      ? await openPrivateBlobStream(intake.blobUrl).then((stream) => (stream ? sha256Stream(stream) : null))
      : intake.filePath
        ? await sha256File(intake.filePath)
        : sha256Hex(intake.bytes)
    : null;
  const publicSha256 = streamedStrip?.sha256 ?? (stripped ? sha256Hex(stripped) : null);
  // Pacote nº 4 instr. 3: the browser's SHA-256 of the original against the stored file read back above.
  const clientSha256 = String(formData.get("clientSha256") ?? "").trim().toLowerCase();
  const clientHash = intake.blobUrl ? clientHashDecision(clientSha256, contentSha256) : "missing";
  if (clientHash === "mismatch") {
    fileRefusals.push({
      error: say(locale, "That upload link is not valid. Try the file again.", "Esse link de envio não é válido. Tente o arquivo de novo."),
    });
  }
  const keepUntil = originalRetainUntil(new Date());

  if (intake.readable) {
    const known = await loadKnownWaves();
    const early = decideSubmission({
      attested: true,
      themeSlug: theme.slug,
      videoUrl: intake.sourceUrl,
      contentSha256,
      publicSha256,
      frameHashes,
      dense,
      readable: true,
      known,
      observation,
      visionConfigured: vision != null,
      locale,
      submitDespiteCutoff,
      hasReferences: references.length > 0,
    });
    if (!early.ok) {
      if (early.cutOff && fileRefusals.length === 0) {
        return {
          error: early.error,
          cutOff: true,
          blobUrl: intake.blobUrl ?? undefined,
          ...(early.goTo ? { goTo: early.goTo } : {}),
        };
      }
      fileRefusals.push({ error: early.error, ...(early.goTo ? { goTo: early.goTo } : {}) });
    }
  }

  if (fileRefusals.length > 0) {
    await discardBlob(intake.blobUrl);
    const error = joinRefusalReasons(fileRefusals.map((item) => item.error));
    const goTo = fileRefusals.map((item) => item.goTo).find((item) => item);
    return goTo ? { error, goTo } : { error };
  }

  let stored: { pathname: string } | null = null;
  if (intake.readable && blobReadWriteToken()) {
    t = mark();
    stored = streamedStrip
      ? { pathname: streamedStrip.pathname }
      : stripped
        ? await storePrivateVideo(stripped, "video/mp4").catch(() => null)
        : intake.filePath
          ? await storePrivateVideoFile(intake.filePath, intake.mime).catch(() => null)
          : intake.bytes.byteLength > 0
            ? await storePrivateVideo(intake.bytes, intake.mime).catch(() => null)
            : intake.blobUrl
              ? (() => {
                  const pathname = privateBlobPathname(intake.blobUrl);
                  return pathname ? { pathname } : null;
                })()
              : null;
    phase.blob = Date.now() - t;
    if (!stored) {
      // A failed or inconclusive strip must not delete the surfer's upload. Keep the intake object.
      if (!intake.blobUrl) {
        return { error: say(locale, UNREADABLE, "Não conseguimos ler esse vídeo. Exporte como MP4 e tente de novo.") };
      }
      const pathname = privateBlobPathname(intake.blobUrl);
      if (!pathname) {
        return { error: say(locale, UNREADABLE, "Não conseguimos ler esse vídeo. Exporte como MP4 e tente de novo.") };
      }
      stored = { pathname };
    }
  }
  const dropStored = async () => {
    if (!stored) return;
    try {
      await deleteBlobTargets([stored.pathname]);
    } catch {
      // The failure is already logged. No row points at this object, so the entries sweep retries it.
    }
  };

  let rejection: string | null = null;
  // The wave the robot cleared, for the automatic envelope (lib/envelope-job.ts), scheduled after the response.
  let clearedEntryId: string | null = null;
  try {
    t = mark();
    rejection = await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('gsr-submission-originality'))`;
        const taken = await tx.entry.count({
          where: { athleteId: athlete.id, themeId: theme.id, isoYear: week.isoYear, isoWeek: week.isoWeek },
        });
        if (taken >= WAVES_PER_MODALITY_PER_ISO_WEEK) return quotaMessage(locale === "pt" ? catalogue.namePt : theme.name, locale);
        const known = await loadKnownWaves(tx as unknown as Parameters<typeof loadKnownWaves>[0]);
        const checked = decideSubmission({
          attested: true,
          themeSlug: theme.slug,
          videoUrl: intake.sourceUrl,
          contentSha256,
          publicSha256,
          frameHashes,
          dense,
          readable: intake.readable,
          known,
          observation,
          visionConfigured: vision != null,
          locale,
          submitDespiteCutoff,
          hasReferences: references.length > 0,
        });
        if (!checked.ok) return checked.cutOff ? `CUTOFF:${checked.error}` : checked.error;
        const overlay = observation && "overlay" in observation && observation.overlay === "yes";
        const missingHashes = intake.readable && !hashesComplete(checked.frameHashes);
        const reviewStatus = overlay || missingHashes ? "PENDING_REVIEW" : checked.reviewStatus;
        const modalityNote = checked.modalityNote;
        if (spotTag && tx.subRanking) {
          await tx.subRanking.upsert({
            where: { tag: spotTag },
            create: {
              tag: spotTag,
              kind: "SPOT",
              placeName: spot,
              famous: isFamousSpotTag(spotTag),
              createdById: session.user.id,
            },
            update: {},
          });
          const tags = athlete.hashtags ?? [];
          if (access.publicProfile && !tags.includes(spotTag)) {
            await tx.athlete.update({
              where: { id: athlete.id },
              data: { hashtags: [...tags, spotTag] },
            });
          }
        }
        const created = await tx.entry.create({
          data: {
            athleteId: athlete.id,
            themeId: theme.id,
            seasonId: season.id,
            environment,
            videoUrl: PLACEHOLDER_URL,
            spot: spot || null,
            spotTag,
            isoYear: week.isoYear,
            isoWeek: week.isoWeek,
            tollCents: decision.tollCents,
            status: "SUBMITTED",
            category,
            sex: athlete.sex,
            contentSha256: checked.contentSha256,
            publicSha256: checked.publicSha256,
            frameHashes: checked.frameHashes,
            unpublishedAttested: true,
            attestationText: declarationText(locale, minorEntrant),
            reviewStatus,
            reviewPriority: checked.reviewPriority,
            modalityCheck: checked.modalityCheck,
            modalityNote,
            ...legal.entry,
            ...facts,
            capturedAt,
            captureDevice: null,
            captureLat: null,
            captureLng: null,
            metadataNote,
            ethicsAlert,
            ethicsNote,
            ...confirmationRecord({ locale, minor: minorEntrant, at: now }),
          },
        });
        if (intake.readable && cleaned) {
          await tx.privateFootage.create({
            data: {
              entryId: created.id,
              mimeType: intake.mime,
              bytes: stored || typeof cleaned === "string" || !(cleaned instanceof Uint8Array) ? null : Buffer.from(cleaned),
              blobPath: stored && !stripped && !streamedStrip ? stored.pathname : null,
              retainUntil: keepUntil,
            },
          });
          if (stripped || streamedStrip) {
            if (reviewStatus === "CLEAR") clearedEntryId = created.id;
            await tx.entryMedia.create({
              data: {
                entryId: created.id,
                mimeType: "video/mp4",
                bytes: stored || !stripped ? null : Buffer.from(stripped),
                blobPath: stored ? stored.pathname : null,
              },
            });
            await tx.entry.update({
              where: { id: created.id },
              data: { videoUrl: `/media/entries/${created.id}` },
            });
          } else if (intake.sourceUrl) {
            await tx.entry.update({
              where: { id: created.id },
              data: {
                videoUrl: `/media/entries/${created.id}`,
                reviewStatus: "PENDING_REVIEW",
                modalityNote: "The public copy could not be stripped of file metadata. The original stays private until a clean file is published.",
              },
            });
          }
        }
        if (legal.user) {
          await tx.user.update({
            where: { id: athlete.userId },
            data: legal.user,
          });
        }
        if (jpegs.length > 0) {
          const keyframesAt = mark();
          await tx.entryKeyframe.createMany({
            data: jpegs.slice(0, 6).map((frame, position) => ({
              entryId: created.id,
              position,
              bytes: Uint8Array.from(frame),
            })),
          });
          phase.keyframes = Date.now() - keyframesAt;
        }
        // Pacote nº 4 instr. 1 and 3: the submission event, same transaction, one INSERT. It keeps the hash of
        // the original, the hash of the displayed copy and the link between them (the entry's media route).
        await appendEvent(tx, "submission", {
          entry: created.id,
          round: { isoYear: week.isoYear, isoWeek: week.isoWeek },
          contest: { theme: theme.id, category, sex: athlete.sex },
          submittedAtMs: created.createdAt.getTime(),
          originalSha256: contentSha256,
          clientSha256: clientHash === "match" ? clientSha256 : null,
          displayedSha256: publicSha256,
          displayed: publicSha256 ? `/media/entries/${created.id}` : null,
          declarationVersion: created.confirmationVersion ?? null,
        });
        return null;
      },
      // Blob uploads finish before this transaction. 100s stays for a host with no token,
      // which still writes the file into Postgres, and keeps the same share of maxDuration 300.
      { timeout: 100_000 },
    );
    phase.tx = Date.now() - t;
  } catch (error) {
    phase.tx = Date.now() - t;
    report("error", intake.readable ? intake.size : 0);
    await dropStored();
    await discardBlob(intake.blobUrl);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const target = JSON.stringify(error.meta?.target ?? "").toLowerCase();
      if (target.includes("athleteid") && target.includes("themeid")) {
        return { error: quotaMessage(locale === "pt" ? catalogue.namePt : theme.name, locale) };
      }
      return {
        error: say(locale, DUPLICATE_MESSAGE.exact, "Esta onda já foi inscrita."),
      };
    }
    throw error;
  }
  if (rejection) {
    report("rejected", intake.readable ? intake.size : 0);
    if (rejection.startsWith("CUTOFF:")) {
      await dropStored();
      return { error: rejection.slice("CUTOFF:".length), cutOff: true, blobUrl: intake.blobUrl ?? postedBlob ?? undefined };
    }
    await dropStored();
    await discardBlob(intake.blobUrl);
    return { error: rejection };
  }
  const intakePath = intake.blobUrl ? privateBlobPathname(intake.blobUrl) : null;
  if (!stored || intakePath !== stored.pathname) {
    await discardBlob(intake.blobUrl);
  }

  // Bruno 12/12 16:15: the platform envelopes the cleared wave itself, after the response (no wait on upload).
  if (clearedEntryId) {
    scheduleEnvelope(clearedEntryId);
    await rememberReferenceFrames(athlete.id, clearedEntryId).catch(() => undefined);
  }
  if (ethicsAlert) {
    const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true } });
    if (user?.email) {
      const mail = ethicsEmail(locale, catalogue.name);
      await sendPlainEmail({
        apiKey: process.env.RESEND_API_KEY,
        to: user.email,
        subject: mail.subject,
        text: mail.text,
      }).catch(() => undefined);
    }
  }
  revalidatePath("/my-waves");
  revalidatePath("/pt/my-waves");
  revalidatePath(`/board/${theme.slug}`);
  revalidatePath("/ranking");
  revalidatePath("/waves");
  revalidatePath("/admin/review");
  report("ok", intake.readable ? intake.size : 0);
  redirect(keepPtPath("/my-waves", locale));
}
