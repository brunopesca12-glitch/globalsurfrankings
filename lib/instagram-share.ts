/**
 * Share on Instagram sits beside the owner's download.
 * Phones hand the video file to the system share sheet. Desktop downloads the file and shows a short hint.
 * Cancelling the sheet is quiet. The platform never posts the wave itself.
 */

export function instagramShareCopy(locale: string) {
  const pt = locale === "pt";
  return {
    label: pt ? "Compartilhar no Instagram" : "Share on Instagram",
    hint: pt
      ? "Vídeo baixado. Abra o Instagram e publique o arquivo."
      : "Video downloaded. Open Instagram and post the file.",
    open: "Instagram",
  };
}

export function shareCancel(error: unknown): boolean {
  return typeof error === "object" && error != null && "name" in error && (error as { name?: string }).name === "AbortError";
}

export type InstagramShareOutcome = "shared" | "cancelled" | "hint";

/**
 * Mobile with a file the browser can share: the share sheet. A cancel stays quiet.
 * Desktop, a browser that cannot share files, or any other failure: download and show the hint.
 */
export async function runInstagramShare(input: {
  mobile: boolean;
  file: File | null;
  canShareFiles: boolean;
  shareFiles: () => Promise<void>;
  download: () => void;
}): Promise<InstagramShareOutcome> {
  if (input.mobile && input.file && input.canShareFiles) {
    try {
      await input.shareFiles();
      return "shared";
    } catch (error) {
      if (shareCancel(error)) return "cancelled";
    }
  }
  input.download();
  return "hint";
}
