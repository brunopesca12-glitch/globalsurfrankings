/**
 * Product cap on clip length, checked at upload (Kai 15:18, 08/12/2026). A clip longer than
 * MAX_CLIP_SECONDS is refused with a reason that states the limit. When the duration cannot be
 * read, the upload follows the existing path and is not refused here.
 */
export const MAX_CLIP_SECONDS = 25;

/** True only when the duration was read and is above the cap. 25.0 s is accepted. */
export function clipTooLong(durationSeconds: number | null | undefined): boolean {
  if (durationSeconds == null || !Number.isFinite(durationSeconds) || durationSeconds <= 0) return false;
  return durationSeconds > MAX_CLIP_SECONDS;
}

export function clipTooLongMessage(locale: "en" | "pt" = "en"): string {
  if (locale === "pt") return `Este clipe passa de ${MAX_CLIP_SECONDS} s. Corte só o início e o fim da onda e reenvie.`;
  return `This clip is longer than ${MAX_CLIP_SECONDS} s. Cut it only at the start and end of the ride and resubmit.`;
}

export function clipLengthHint(locale: "en" | "pt" = "en"): string {
  if (locale === "pt") return `Duração máxima do clipe: ${MAX_CLIP_SECONDS} s.`;
  return `Maximum clip length: ${MAX_CLIP_SECONDS} s.`;
}

/**
 * Browser-side read of a picked file's duration, from the container metadata only.
 * Resolves null when the browser cannot read it (unknown length, error, timeout).
 */
export function readClipDuration(file: Blob, timeoutMs = 5_000): Promise<number | null> {
  return new Promise((resolve) => {
    if (typeof document === "undefined" || typeof URL.createObjectURL !== "function") return resolve(null);
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    let done = false;
    const finish = (value: number | null) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      video.removeAttribute("src");
      URL.revokeObjectURL(url);
      resolve(value != null && Number.isFinite(value) && value > 0 ? value : null);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    video.preload = "metadata";
    video.muted = true;
    video.onloadedmetadata = () => finish(video.duration);
    video.onerror = () => finish(null);
    video.src = url;
  });
}
