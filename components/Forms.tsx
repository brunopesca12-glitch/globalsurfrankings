"use client";

import Link from "next/link";
import { useActionState, useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { login, register, type FormState } from "@/app/actions/auth";
import { lightButton, lightField, lightLink } from "@/components/light-ui";
import { requestPasswordReset, resetPassword } from "@/app/actions/password";
import { submitEntry, type EntryState } from "@/app/actions/entry";
import { completeAthleteProfile, updateProfile, type ProfileState } from "@/app/actions/profile";
import { ageBand, saoPauloToday, signupCollectsGuardian } from "@/lib/age";
import { UNDERAGE_AT_13, UNDERAGE_AT_18, underageMessage, type MinimumAge } from "@/lib/min-age";
import { ORIGINAL_BLOB_ACCESS } from "@/lib/blob-access";
import { PART_STALL_MS, sendsPartsAsBlobs, uploadInBlobParts } from "@/lib/blob-part-upload";
import { fileSha256Hex } from "@/lib/file-sha256";
import { uploadCeiling, uploadLimitLabel, uploadTooLargeMessage } from "@/lib/upload-limit";
import { clipLengthHint, clipTooLong, clipTooLongMessage, readClipDuration } from "@/lib/clip-length";
import {
  classifyUploadFailure,
  isAbortError,
  uploadFailureMessage,
  uploadRetryLabel,
  watchUploadStall,
  type UploadFailureKind,
  type UploadStallWatch,
} from "@/lib/upload-stall";
import { SAME_TITLE } from "@/lib/modality";
import { splitRefusalReasons } from "@/lib/refusal-reasons";
import { BIG_WAVE_NOTE, BIG_WAVE_NOTE_PT, BIG_WAVE_SLUG } from "@/lib/big-wave";
import { declarationPieces } from "@/lib/agreement-label";
import { seasonBanReminder } from "@/lib/entry-confirmations";
import { copy } from "@/lib/i18n";
import { SPOT_MAX_LENGTH, spotCopy } from "@/lib/envelope";
import type { Locale } from "@/lib/locale-path";

const field = "mt-1 w-full border border-line bg-white px-3 py-2 outline-none focus:border-ocean";
const button = "bg-ocean px-4 py-2 text-paper disabled:opacity-60";

function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p className="border border-stamp/40 bg-white px-3 py-2 text-sm text-stamp" role="alert">
      {message}
    </p>
  );
}

/** The signup refusal stays English in the action. /pt only changes what the form shows. */
function signupRefusal(message: string | null, locale: Locale): string | null {
  if (!message || locale !== "pt") return message;
  return message
    .replace(UNDERAGE_AT_13, "Você precisa ter 13 anos ou mais para criar uma conta.")
    .replace(UNDERAGE_AT_18, "Você precisa ter 18 anos ou mais para criar uma conta.")
    .replace(" Try again in an hour.", " Tente de novo em uma hora.")
    .replace("An account with that email already exists.", "Já existe uma conta com esse e-mail.")
    .replace("Invalid email or password.", "E-mail ou senha inválidos.");
}

function useSubmitLock(state: { error: string | null }) {
  const lock = useRef(false);
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    lock.current = false;
    setLocked(false);
  }, [state]);
  function guard(formData: FormData, submit: (formData: FormData) => void) {
    if (lock.current) return;
    lock.current = true;
    setLocked(true);
    submit(formData);
  }
  return { locked, guard };
}

export function BirthDateField({ minAge }: { minAge: MinimumAge }) {
  const [birth, setBirth] = useState("");
  const today = saoPauloToday();
  const band = birth ? ageBand(birth, today) : null;
  const blocked = band != null && minAge !== 0 && (minAge === 18 ? band !== "18+" : band === "under-13");
  const needsGuardian = signupCollectsGuardian(band, minAge);
  return (
    <label className="block text-sm">
      Date of birth
      <input
        className={field}
        name="birthDate"
        type="date"
        required
        value={birth}
        onChange={(event) => setBirth(event.target.value)}
      />
      <span className="mt-1 block text-xs text-ink/60">
        {needsGuardian
          ? "Ages 13 to 17 need a guardian's email. You cannot change this date later."
          : blocked
            ? underageMessage(minAge)
            : "We use this date to place the account. You cannot change it later."}
      </span>
    </label>
  );
}

export function CompleteProfileForm({
  privateProfile = false,
  locale = "en",
  askSex = true,
  askCountry = true,
  sex = "",
  country = "",
}: {
  privateProfile?: boolean;
  locale?: Locale;
  askSex?: boolean;
  askCountry?: boolean;
  sex?: "M" | "W" | "";
  country?: string;
}) {
  const [state, action, pending] = useActionState(completeAthleteProfile, { error: null, saved: false } satisfies ProfileState);
  const t = copy(locale);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <ErrorNote message={signupRefusal(state.error, locale)} />
      {state.saved ? <p className="text-sm text-ocean">{t.profileSavedEnter}</p> : null}
      {askSex ? (
        <label className="block text-sm">
          {t.gender}
          <select className={field} name="sex" defaultValue={sex || "M"}>
            <option value="M">{t.men}</option>
            <option value="W">{t.women}</option>
          </select>
        </label>
      ) : (
        <input type="hidden" name="sex" value={sex} />
      )}
      {askCountry ? (
        <label className="block text-sm">
          {t.country}
          <input className={field} name="country" defaultValue={country} maxLength={2} required />
        </label>
      ) : privateProfile ? null : (
        <input type="hidden" name="country" value={country} />
      )}
      {privateProfile ? null : (
        <>
          <label className="block text-sm">
            {t.city}
            <input className={field} name="city" maxLength={80} />
          </label>
          <label className="block text-sm">
            {t.club}
            <input className={field} name="club" maxLength={80} />
          </label>
        </>
      )}
      <button className={button} type="submit" disabled={pending}>
        {pending ? t.saving : t.saveProfile}
      </button>
    </form>
  );
}

export function LoginForm({ callbackUrl = "", locale = "en" }: { callbackUrl?: string; locale?: Locale }) {
  const [state, action, pending] = useActionState(login, { error: null } satisfies FormState);
  const { locked, guard } = useSubmitLock(state);
  const t = copy(locale);
  return (
    <form action={(formData) => guard(formData, action)} className="space-y-4">
      <ErrorNote message={signupRefusal(state.error, locale)} />
      {callbackUrl ? <input type="hidden" name="callbackUrl" value={callbackUrl} /> : null}
      <label className="block text-sm">
        {t.email}
        <input className={lightField} name="email" type="email" autoComplete="email" required />
      </label>
      <label className="block text-sm">
        {t.password}
        <input className={lightField} name="password" type="password" autoComplete="current-password" required />
      </label>
      <p className="text-sm">
        <Link href="/forgot-password" className={lightLink}>
          {t.forgot}
        </Link>
      </p>
      <button className={lightButton} type="submit" disabled={pending || locked}>
        {pending || locked ? t.signingIn : t.signIn}
      </button>
    </form>
  );
}

export function RegisterForm({ minAge, locale = "en" }: { minAge: MinimumAge; locale?: Locale }) {
  const [state, action, pending] = useActionState(register, { error: null } satisfies FormState);
  const { locked, guard } = useSubmitLock(state);
  const [birth, setBirth] = useState("");
  const today = saoPauloToday();
  const band = birth ? ageBand(birth, today) : null;
  const blocked = band != null && minAge !== 0 && (minAge === 18 ? band !== "18+" : band === "under-13");
  const minor = signupCollectsGuardian(band, minAge);
  const t = copy(locale);
  const href = (path: string) => (locale === "pt" ? `/pt${path}` : path);
  return (
    <form action={(formData) => guard(formData, action)} className="space-y-4">
      <ErrorNote message={signupRefusal(state.error, locale)} />
      <label className="block text-sm">
        {t.nickname}
        <input className={field} name="displayName" required minLength={2} maxLength={80} autoComplete="nickname" />
        <span className="mt-1 block text-xs text-ink/60">{t.nicknameHelp}</span>
      </label>
      <label className="block text-sm">
        {t.email}
        <input className={field} name="email" type="email" autoComplete="email" required />
      </label>
      <label className="block text-sm">
        {t.password}
        <input className={field} name="password" type="password" autoComplete="new-password" minLength={8} required />
      </label>
      <label className="block text-sm">
        {t.birth}
        <input
          className={field}
          name="birthDate"
          type="date"
          required
          value={birth}
          onChange={(event) => setBirth(event.target.value)}
        />
        <span className="mt-1 block text-xs text-ink/60">
          {band ? t.birthLocked : t.birthHelp}
        </span>
      </label>
      {blocked ? (
        <p className="border border-stamp/40 bg-white px-3 py-2 text-sm text-stamp">{signupRefusal(underageMessage(minAge), locale)}</p>
      ) : null}
      {minor ? (
        <label className="block text-sm">
          {t.guardianEmail}
          <input className={field} name="guardianEmail" type="email" autoComplete="off" required />
          <span className="mt-1 block text-xs text-ink/60">{t.guardianHelp}</span>
        </label>
      ) : null}
      {band === "18+" && !blocked ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            {t.gender}
            <select className={field} name="sex" defaultValue="M">
              <option value="M">{t.men}</option>
              <option value="W">{t.women}</option>
            </select>
          </label>
          <label className="block text-sm">
            {t.country}
            <input className={field} name="country" defaultValue="BR" maxLength={2} required />
          </label>
        </div>
      ) : null}
      <label className="flex items-start gap-2 text-sm">
        <input className="mt-1" type="checkbox" name="rules" required />
        <span>
          <Link href={href("/rules")} className="text-ocean">
            {t.rulesBox}
          </Link>
        </span>
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input className="mt-1" type="checkbox" name="terms" required />
        <span>
          {minor ? (
            <>
              <Link href={href("/terms")} className="text-ocean">
                {t.termsMinor}
              </Link>
            </>
          ) : (
            <>
              <Link href={href("/terms")} className="text-ocean">
                {t.termsAdult}
              </Link>
            </>
          )}
        </span>
      </label>
      <button className={button} type="submit" disabled={pending || locked || blocked}>
        {pending || locked ? t.creating : t.create}
      </button>
    </form>
  );
}

export function ProfileForm({
  displayName,
  handle = "",
  displayNameLocked = false,
  displayNameLockedNotice = null,
  city,
  club,
  country,
  bio,
  hashtags,
  walletNetwork,
  walletAddress,
  showWallet = false,
  privateProfile = false,
  locale = "en",
  askCountry = true,
}: {
  displayName: string;
  handle?: string;
  displayNameLocked?: boolean;
  displayNameLockedNotice?: string | null;
  city: string;
  club: string;
  country: string;
  bio: string;
  hashtags: string;
  walletNetwork: string;
  walletAddress: string;
  showWallet?: boolean;
  privateProfile?: boolean;
  locale?: Locale;
  askCountry?: boolean;
}) {
  const [state, action, pending] = useActionState(updateProfile, { error: null, saved: false } satisfies ProfileState);
  const t = copy(locale);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <ErrorNote message={signupRefusal(state.error, locale)} />
      {state.saved ? <p className="text-sm text-ocean">{t.profileSaved}</p> : null}
      <label className="block text-sm">
        {t.displayName}
        {displayNameLocked ? <input type="hidden" name="displayName" value={displayName} /> : null}
        <input
          className={field}
          name={displayNameLocked ? undefined : "displayName"}
          defaultValue={displayName}
          required
          minLength={2}
          maxLength={80}
          autoComplete="nickname"
          disabled={displayNameLocked}
          readOnly={displayNameLocked}
        />
        <span className="mt-1 block text-xs text-ink/60">{t.displayNameHelp}</span>
        {displayNameLockedNotice ? (
          <span className="mt-1 block text-xs text-ink/70" data-testid="display-name-locked">
            {displayNameLockedNotice}
          </span>
        ) : null}
      </label>
      {handle ? (
        <p className="text-sm" data-testid="profile-handle">
          <span className="block">{t.handleLabel}</span>
          <span className="mt-1 block text-ink/80">@{handle}</span>
          <span className="mt-1 block text-xs text-ink/60">
            {t.handleHelp} /athlete/{handle}
          </span>
        </p>
      ) : null}
      {privateProfile ? null : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              {t.city}
              <input className={field} name="city" defaultValue={city} />
            </label>
            <label className="block text-sm">
              {t.club}
              <input className={field} name="club" defaultValue={club} />
            </label>
          </div>
          <label className="block text-sm">
            {t.hashtags}
            <input className={field} name="hashtags" defaultValue={hashtags} placeholder="#poolride #ubatuba" />
            <span className="mt-1 block text-xs text-ink/60">
              {locale === "pt" ? "Separe com espaço, # ou vírgula." : "Separate with a space, #, or a comma."}
            </span>
          </label>
        </>
      )}
      {askCountry ? (
        <label className="block text-sm">
          {t.country}
          <input className={field} name="country" defaultValue={country} maxLength={2} required />
        </label>
      ) : null}
      {privateProfile ? (
        <p className="text-xs text-ink/60">{t.privateFields}</p>
      ) : null}
      {showWallet ? (
        <fieldset className="space-y-3 border border-line px-3 py-3">
          <legend className="px-1 text-sm">{t.wallet}</legend>
          <p className="text-xs text-ink/60">{t.walletHelp}</p>
          <label className="block text-sm">
            {t.network}
            <select className={field} name="walletNetwork" defaultValue={walletNetwork || "ethereum"}>
              <option value="ethereum">Ethereum</option>
              <option value="solana">Solana</option>
              <option value="other">{t.otherNetwork}</option>
            </select>
          </label>
          <label className="block text-sm">
            {t.address}
            <input className={field} name="walletAddress" defaultValue={walletAddress} autoComplete="off" />
          </label>
        </fieldset>
      ) : null}
      {privateProfile ? null : (
        <label className="block text-sm">
          {t.note}
          <textarea className={field} name="bio" defaultValue={bio} rows={3} maxLength={280} />
        </label>
      )}
      <button className={button} type="submit" disabled={pending}>
        {pending ? t.saving : t.saveProfile}
      </button>
    </form>
  );
}

export type ThemeOption = {
  slug: string;
  name: string;
  poolOnly: boolean;
  oceanOnly: boolean;
  oneLiner?: string;
  /** Divisions this athlete may choose for this modality (items 9, 9b, 9c). */
  divisions?: { code: string; label: string }[];
  /** Pre-selected division: the easiest one the athlete reaches (induction). */
  induced?: string;
};

function DeclarationBox({ locale, minor }: { locale: Locale; minor: boolean }) {
  const id = "entry-declaration";
  const pieces = declarationPieces(locale, minor);
  return (
    <div className="flex items-start gap-2 py-1 text-sm">
      <label htmlFor={id} className="inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center">
        <input id={id} className="h-6 w-6" type="checkbox" name="declaration" value="on" required />
      </label>
      <span className="min-w-0 flex-1 py-2 leading-6">
        {pieces.map((piece, index) =>
          piece.kind === "link" ? (
            <Link
              key={`${piece.href}-${index}`}
              href={piece.href}
              target="_blank"
              rel="noopener"
              className="py-2 text-ocean"
              onClick={(event) => event.stopPropagation()}
            >
              {piece.text}
            </Link>
          ) : (
            <label key={index} htmlFor={id} className="cursor-pointer py-2">
              {piece.text}
            </label>
          ),
        )}
      </span>
    </div>
  );
}

export function EntryForm({
  themes,
  usedSlugs,
  poolChoiceLabel,
  blobUpload = false,
  privateUpload = false,
  locale = "en",
  minor = false,
  afterStepOne = null,
  divisionChoice = false,
  spotChoices = [],
}: {
  themes: ThemeOption[];
  usedSlugs: readonly string[];
  poolChoiceLabel: string;
  /** When set, large files go straight to storage instead of through the server. */
  blobUpload?: boolean;
  privateUpload?: boolean;
  locale?: Locale;
  /** Kept for callers. Every entrant accepts the Terms. */
  minor?: boolean;
  afterStepOne?: ReactNode;
  /** Show the division choice (items 9, 9b, 9c). */
  divisionChoice?: boolean;
  spotChoices?: { tag: string; placeName: string }[];
}) {
  const [state, action, pending] = useActionState(submitEntry, { error: null } satisfies EntryState);
  const [localError, setLocalError] = useState<string | null>(null);
  const [fileBlocked, setFileBlocked] = useState(false);
  // Clip length cap (lib/clip-length.ts): the picked file, and its duration once the browser read it.
  const pickedFile = useRef<File | null>(null);
  const pickedDuration = useRef<number | null>(null);
  const durationRead = useRef<Promise<number | null>>(Promise.resolve(null));
  const [uploading, setUploading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [retryable, setRetryable] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const stallRef = useRef<UploadStallWatch | null>(null);
  const uploadGen = useRef(0);
  const uploadLimit = uploadCeiling(blobUpload);
  const [theme, setTheme] = useState(themes[0]?.slug ?? "");
  const selected = themes.find((item) => item.slug === theme);
  // Induction (items 9, 9c): the first option, pre-selected, is the easiest division for the athlete.
  const [division, setDivision] = useState(themes[0]?.induced ?? "");
  const divisionOptions = selected?.divisions ?? [];
  const modalityUsed = usedSlugs.includes(theme);
  const [environment, setEnvironment] = useState<"OCEAN" | "POOL">("OCEAN");
  // A refused pool wave offers a Pool modality. The button switches the form and hides that refusal.
  const [movedFrom, setMovedFrom] = useState<EntryState | null>(null);
  const [keptBlobUrl, setKeptBlobUrl] = useState<string | null>(null);
  const [submitAnyway, setSubmitAnyway] = useState(false);
  const stayInTitle = state.goTo === SAME_TITLE;
  const fileRef = useRef<HTMLInputElement>(null);
  const goTo =
    state.goTo && state !== movedFrom
      ? stayInTitle
        ? themes.find((item) => item.slug === theme)
        : themes.find((item) => item.slug === state.goTo)
      : undefined;
  const shownError = state === movedFrom ? null : state.error;
  const cutOffAlert = Boolean(state.cutOff && state !== movedFrom && !localError);
  const [spot, setSpot] = useState("");
  const [, startTransition] = useTransition();
  const busy = pending || uploading || checking;
  const showChecking = checking || progress === 100 || (pending && !uploading);
  const t = copy(locale);
  const sawPending = useRef(false);

  useEffect(() => {
    if (!checking) {
      sawPending.current = false;
      return;
    }
    if (pending) sawPending.current = true;
    if (sawPending.current && !pending) {
      setChecking(false);
      setProgress(null);
    }
  }, [pending, checking]);

  // redirect() from sign-up keeps that page's scroll offset, so the title opens off screen.
  useLayoutEffect(() => {
    const root = document.documentElement;
    const previous = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    root.getClientRects();
    window.scrollTo(0, 0);
    root.style.scrollBehavior = previous;
  }, []);

  useEffect(() => {
    return () => {
      uploadGen.current += 1;
      abortRef.current?.abort();
      abortRef.current = null;
      stallRef.current?.stop();
      stallRef.current = null;
    };
  }, []);

  function failUpload(kind: UploadFailureKind) {
    stallRef.current?.stop();
    stallRef.current = null;
    setUploading(false);
    setProgress(null);
    setLocalError(uploadFailureMessage(kind, locale));
    setRetryable(true);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    setLocalError(null);
    const form = event.currentTarget;
    const file = (form.elements.namedItem("video") as HTMLInputElement | null)?.files?.[0];
    if (file && file.size > uploadLimit) {
      event.preventDefault();
      setFileBlocked(true);
      setLocalError(uploadTooLargeMessage(uploadLimit, locale));
      setRetryable(false);
      return;
    }
    if (file && pickedFile.current === file) {
      // Unknown duration (null) does not block here; the server checks again.
      const duration = pickedDuration.current ?? (await durationRead.current);
      if (clipTooLong(duration)) {
        event.preventDefault();
        setFileBlocked(true);
        setLocalError(clipTooLongMessage(locale));
        setRetryable(false);
        return;
      }
    }
    if (fileBlocked) {
      event.preventDefault();
      setLocalError(uploadTooLargeMessage(uploadLimit, locale));
      setRetryable(false);
      return;
    }
    if (submitAnyway && (keptBlobUrl || state.blobUrl)) {
      event.preventDefault();
      const data = new FormData(form);
      data.delete("video");
      data.set("blobUrl", keptBlobUrl || state.blobUrl || "");
      data.set("submitDespiteCutoff", "on");
      startTransition(() => {
        action(data);
      });
      return;
    }
    if (!blobUpload || !file || file.size === 0) return;
    event.preventDefault();
    setLocalError(null);
    setRetryable(false);
    setUploading(true);
    setProgress(0);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const generation = ++uploadGen.current;
    stallRef.current?.stop();
    // WebKit cannot send the SDK's streamed parts (lib/blob-part-upload.ts); it sends Blob parts.
    const blobParts = sendsPartsAsBlobs(navigator.userAgent);
    const stall = watchUploadStall({
      onStall: () => {
        if (uploadGen.current !== generation) return;
        controller.abort();
        failUpload("stall");
      },
      stallMs: blobParts ? PART_STALL_MS : undefined,
    });
    stallRef.current = stall;

    let handedOff = false;
    try {
      const client = await import("@vercel/blob/client");
      const safeName = file.name.split(/[/\\]/).pop()?.replace(/[^a-zA-Z0-9._-]/g, "") || "wave.mp4";
      const onProgress = (percentage: number) => {
        if (uploadGen.current !== generation) return;
        setProgress(Math.round(percentage));
        stall.recordProgress();
      };
      // Pacote nº 4 instr. 3: hash the original in the browser while it uploads; the server re-reads the stored file.
      const fileHash = fileSha256Hex(file).catch(() => null);
      const blob = blobParts
        ? await uploadInBlobParts(
            { fetch: window.fetch.bind(window), createMultipartUploader: client.createMultipartUploader },
            {
              file,
              pathname: `waves/${safeName}`,
              handleUploadUrl: "/api/video-upload",
              clientPayload: JSON.stringify({ theme }),
              access: ORIGINAL_BLOB_ACCESS,
              contentType: file.type || "video/mp4",
              signal: controller.signal,
              onProgress,
            },
          )
        : await client.upload(`waves/${safeName}`, file, {
            access: ORIGINAL_BLOB_ACCESS,
            handleUploadUrl: "/api/video-upload",
            contentType: file.type || "video/mp4",
            multipart: true,
            clientPayload: JSON.stringify({ theme }),
            abortSignal: controller.signal,
            onUploadProgress: ({ percentage }) => onProgress(percentage),
          });
      if (uploadGen.current !== generation || controller.signal.aborted) return;
      stall.stop();
      stallRef.current = null;
      // submitEntry creates the wave only after this client upload returns a url.
      const data = new FormData(form);
      data.delete("video");
      data.set("blobUrl", blob.url);
      const clientSha256 = await fileHash;
      if (clientSha256) data.set("clientSha256", clientSha256);
      startTransition(() => {
        action(data);
      });
      handedOff = true;
    } catch (error) {
      if (uploadGen.current !== generation || controller.signal.aborted || isAbortError(error)) {
        return;
      }
      const fileNow = (form.elements.namedItem("video") as HTMLInputElement | null)?.files?.[0];
      if (fileNow && fileNow.size > uploadLimit) {
        stall.stop();
        stallRef.current = null;
        setUploading(false);
        setProgress(null);
        setLocalError(uploadTooLargeMessage(uploadLimit, locale));
        setRetryable(false);
        return;
      }
      failUpload(classifyUploadFailure(error));
      return;
    } finally {
      if (uploadGen.current === generation && !controller.signal.aborted) {
        stallRef.current?.stop();
        stallRef.current = null;
        setUploading(false);
        if (handedOff) {
          setChecking(true);
          setProgress(100);
        } else {
          setProgress(null);
        }
      }
    }
  }

  return (
    <form action={action} className="space-y-4" onSubmit={handleSubmit}>
      {cutOffAlert ? (
        <div className="border border-stamp/40 bg-white px-3 py-3 text-sm" role="alert" data-testid="cut-off-alert">
          {splitRefusalReasons(shownError).map((reason) => (
            <p key={reason}>{reason}</p>
          ))}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="border border-ink px-3 py-2 text-sm"
              data-testid="cut-off-swap-video"
              onClick={() => {
                if (fileRef.current) fileRef.current.value = "";
                setKeptBlobUrl(null);
                setSubmitAnyway(false);
                setMovedFrom(state);
              }}
            >
              {locale === "pt" ? "Trocar vídeo" : "Swap video"}
            </button>
            <button
              type="button"
              className="border border-ink px-3 py-2 text-sm"
              data-testid="cut-off-submit-anyway"
              onClick={() => {
                const form = fileRef.current?.form;
                if (!form) return;
                const data = new FormData(form);
                const blob = state.blobUrl ?? keptBlobUrl;
                if (blob) {
                  data.delete("video");
                  data.set("blobUrl", blob);
                }
                data.set("submitDespiteCutoff", "on");
                setKeptBlobUrl(blob);
                setSubmitAnyway(true);
                startTransition(() => {
                  action(data);
                });
              }}
            >
              {locale === "pt" ? "Enviar mesmo assim" : "Submit anyway"}
            </button>
          </div>
        </div>
      ) : (
        splitRefusalReasons(localError ?? shownError).map((reason) => <ErrorNote key={reason} message={reason} />)
      )}
      <input type="hidden" name="locale" value={locale} />
      {submitAnyway ? <input type="hidden" name="submitDespiteCutoff" value="on" /> : null}
      {keptBlobUrl ? <input type="hidden" name="blobUrl" value={keptBlobUrl} /> : null}
      {!cutOffAlert && (localError || shownError) ? (
        <div className="flex flex-wrap gap-2">
          {!localError && goTo && !stayInTitle ? (
            <button
              type="button"
              className="border border-ink px-3 py-2 text-sm"
              data-testid={goTo.poolOnly ? "resubmit-pool-ride" : "resubmit-other-title"}
              onClick={() => {
                setTheme(goTo.slug);
                setEnvironment(goTo.poolOnly ? "POOL" : "OCEAN");
                setMovedFrom(state);
              }}
            >
              {locale === "pt" ? `Reenviar em ${goTo.name}` : `Resubmit in ${goTo.name}`}
            </button>
          ) : null}
          <button
            type="button"
            className="border border-ink px-3 py-2 text-sm"
            data-testid="resubmit-another-video"
            onClick={() => {
              if (fileRef.current) {
                fileRef.current.value = "";
                fileRef.current.scrollIntoView?.({ block: "center" });
                fileRef.current.click();
              }
              pickedFile.current = null;
              pickedDuration.current = null;
              setKeptBlobUrl(null);
              setFileBlocked(false);
              setLocalError(null);
              setMovedFrom(state);
            }}
          >
            {locale === "pt" ? "Reenviar com outro vídeo" : "Resubmit with another video"}
          </button>
        </div>
      ) : null}
      {localError || shownError ? null : modalityUsed && selected ? (
        <p className="border border-line bg-white px-3 py-2 text-sm">
          {locale === "pt"
            ? `Você já inscreveu uma onda em ${selected.name} nesta semana.`
            : `You already entered a wave in ${selected.name} this week.`}
        </p>
      ) : null}
      <p className="font-serif text-lg leading-none">1</p>
      <label className="block text-sm">
        {locale === "pt" ? "Modalidade" : "Modality"}
        <select className={field} name="theme" required value={theme} onChange={(event) => setTheme(event.target.value)}>
          {themes.map((theme) => (
            <option key={theme.slug} value={theme.slug}>
              {theme.name}
              {theme.poolOnly ? (locale === "pt" ? " · só piscina de ondas" : " · wave pool only") : ""}
              {theme.oceanOnly ? (locale === "pt" ? " · só oceano" : " · ocean only") : ""}
              {usedSlugs.includes(theme.slug) ? (locale === "pt" ? " · inscrita nesta semana" : " · entered this week") : ""}
            </option>
          ))}
        </select>
        {selected?.oneLiner ? (
          <span className="mt-1 block text-xs text-ink/60" data-testid="entry-modality-oneliner">
            {selected.oneLiner}
          </span>
        ) : null}
        {divisionChoice ? null : (
          <span className="mt-1 block text-xs text-ink/60">
            {locale === "pt" ? "Sua divisão é definida pela sua idade." : "Your division is set by your age."}
          </span>
        )}
      </label>
      {divisionChoice && divisionOptions.length > 0 ? (
        <label className="block text-sm" data-testid="entry-division">
          {locale === "pt" ? "Divisão" : "Division"}
          <select
            className={field}
            name="division"
            required
            value={divisionOptions.some((item) => item.code === division) ? division : (selected?.induced ?? divisionOptions[0]!.code)}
            onChange={(event) => setDivision(event.target.value)}
          >
            {[...divisionOptions]
              .sort((a, b) => Number(b.code === selected?.induced) - Number(a.code === selected?.induced))
              .map((item) => (
                <option key={item.code} value={item.code}>
                  {item.label}
                </option>
              ))}
          </select>
          <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink/60">
            {locale === "pt"
              ? "Você escolhe a divisão, desde que tenha a idade da divisão no dia da onda. A primeira opção é a mais fácil para você."
              : "You choose the division, as long as you meet its age rule on the day of the wave. The first option is the easiest one for you."}
          </span>
        </label>
      ) : null}
      <div className="text-sm">
        {theme === BIG_WAVE_SLUG ? (
          <span className="mt-1 block text-xs text-ink/60">{locale === "pt" ? BIG_WAVE_NOTE_PT : BIG_WAVE_NOTE}</span>
        ) : null}
        {null}
      </div>
      <fieldset className="text-sm">
        <legend className="mb-2">{t.environment}</legend>
        <label className="mr-4">
          <input
            className="mr-2"
            type="radio"
            name="environment"
            value="OCEAN"
            checked={environment === "OCEAN"}
            onChange={() => setEnvironment("OCEAN")}
          />
          {t.ocean}
        </label>
        <label>
          <input
            className="mr-2"
            type="radio"
            name="environment"
            value="POOL"
            checked={environment === "POOL"}
            onChange={() => setEnvironment("POOL")}
          />
          {poolChoiceLabel}
        </label>
      </fieldset>
      <p className="font-serif text-lg leading-none">2</p>
      <label className="block text-sm">
        {t.videoFile}
        <input
          className={field}
          name="video"
          ref={fileRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
          onChange={(event) => {
            const file = event.target.files?.[0];
            pickedFile.current = file ?? null;
            pickedDuration.current = null;
            durationRead.current = file ? readClipDuration(file) : Promise.resolve(null);
            const read = durationRead.current;
            void read.then((duration) => {
              if (pickedFile.current !== file) return;
              pickedDuration.current = duration;
              if (clipTooLong(duration)) {
                setFileBlocked(true);
                setLocalError(clipTooLongMessage(locale));
              }
            });
            if (file && file.size > uploadLimit) {
              setFileBlocked(true);
              setLocalError(uploadTooLargeMessage(uploadLimit, locale));
              event.target.value = "";
              pickedFile.current = null;
              return;
            }
            setFileBlocked(false);
            setLocalError(null);
          }}
        />
      </label>
      <p className="text-xs text-ink/60">
        {t.fileHelp} {locale === "pt" ? "MP4, WebM ou MOV." : "MP4, WebM, or MOV."} {t.recordHint} {uploadLimitLabel(uploadLimit)}. {clipLengthHint(locale)}
      </p>
      <label className="block text-sm">
        {spotCopy(locale).label}
        <input
          className={field}
          name="spot"
          required
          minLength={2}
          maxLength={SPOT_MAX_LENGTH}
          value={spot}
          onChange={(event) => setSpot(event.target.value)}
          onInvalid={(event) => event.currentTarget.setCustomValidity(spotCopy(locale).missing)}
          onInput={(event) => event.currentTarget.setCustomValidity("")}
          data-testid="entry-spot"
          list="entry-spot-choices"
        />
        <datalist id="entry-spot-choices">
          {spotChoices.map((choice) => (
            <option key={choice.tag} value={choice.placeName}>
              #{choice.tag}
            </option>
          ))}
        </datalist>
        <span className="mt-1 block text-xs text-ink/60">{spotCopy(locale).hint}</span>
      </label>
      <p className="font-serif text-lg leading-none">3</p>
      <p className="text-sm text-ink/80" data-testid="season-ban-reminder">
        {seasonBanReminder(locale)}
      </p>
      <DeclarationBox locale={locale} minor={minor} />
      {showChecking ? (
        <div data-testid="video-check" role="status" aria-live="polite">
          <p className="text-sm">{t.checkingDetail}</p>
          <div className="mt-2 h-1 overflow-hidden bg-line" role="progressbar" aria-busy="true" aria-valuetext={t.checking}>
            <div className="gsr-check-bar h-1 w-1/3 bg-ocean" />
          </div>
        </div>
      ) : uploading ? (
        <div>
          <p className="text-sm" role="status">
            {locale === "pt" ? "Enviando" : "Uploading"}
            {progress == null ? "" : ` ${progress}%`}.{" "}
            {locale === "pt" ? "Mantenha esta página aberta." : "Keep this page open."}
          </p>
          <div
            className="mt-2 h-1 bg-line"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress ?? 0}
          >
            <div className="h-1 bg-ocean" style={{ width: `${progress ?? 0}%` }} />
          </div>
        </div>
      ) : null}
      {retryable && !uploading ? (
        <button
          className={`${button} min-h-12 w-full text-base`}
          type="submit"
          disabled={fileBlocked || themes.length === 0}
        >
          {uploadRetryLabel(locale)}
        </button>
      ) : (
        <button className={`${button} min-h-12 w-full text-base`} type="submit" disabled={busy || fileBlocked || themes.length === 0}>
          {busy ? t.checking : t.enterWave}
        </button>
      )}
      {afterStepOne}
    </form>
  );
}

export function ForgotPasswordForm({ locale = "en" }: { locale?: Locale }) {
  const [state, action, pending] = useActionState(requestPasswordReset, { error: null, notice: null });
  const t = copy(locale);
  return (
    <form action={action} className="space-y-4">
      <ErrorNote message={state.error} />
      {state.notice ? <p className="rounded-lg border border-[#d9dde0] bg-[#fafafa] px-3 py-2 text-sm text-[#0b0d0e]">{state.notice}</p> : null}
      <label className="block text-sm">
        {t.email}
        <input className={lightField} name="email" type="email" autoComplete="email" required />
      </label>
      <button className={lightButton} type="submit" disabled={pending}>
        {pending ? t.sendingReset : t.sendReset}
      </button>
    </form>
  );
}

export function ResetPasswordForm({ token, locale = "en" }: { token: string; locale?: Locale }) {
  const [state, action, pending] = useActionState(resetPassword, { error: null, notice: null });
  const t = copy(locale);
  return (
    <form action={action} className="space-y-4">
      <ErrorNote message={state.error} />
      {state.notice ? <p className="rounded-lg border border-[#d9dde0] bg-[#fafafa] px-3 py-2 text-sm text-[#0b0d0e]">{state.notice}</p> : null}
      <input type="hidden" name="token" value={token} />
      <label className="block text-sm">
        {t.newPassword}
        <input className={lightField} name="password" type="password" autoComplete="new-password" minLength={8} required />
      </label>
      <label className="block text-sm">
        {t.confirmPassword}
        <input className={lightField} name="confirm" type="password" autoComplete="new-password" minLength={8} required />
      </label>
      <button className={lightButton} type="submit" disabled={pending}>
        {pending ? t.savingPassword : t.savePassword}
      </button>
    </form>
  );
}
