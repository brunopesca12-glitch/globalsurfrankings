export type AthleteCardShareFormat = "post" | "story";

export function athleteCardShareFileName(handle: string, week: number, format: AthleteCardShareFormat): string {
  return `gsr-${handle}-w${week}-${format}.png`;
}

export function athleteCardSharePath(handle: string, format: AthleteCardShareFormat, locale: "en" | "pt"): string {
  const lang = locale === "pt" ? "&lang=pt" : "";
  return `/athlete/${encodeURIComponent(handle)}/card.png?format=${format}${lang}`;
}

type ShareNavigator = {
  canShare?: (data: { files?: File[] }) => boolean;
  share?: (data: { files?: File[]; title?: string; text?: string }) => Promise<void>;
};

export type AthleteCardShareDeps = {
  fetch?: typeof fetch;
  navigator?: ShareNavigator;
  download?: (file: File) => void;
};

function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function isAbortError(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "name" in error && (error as { name: string }).name === "AbortError");
}

/** Fetch the card PNG, open the native share sheet when files are supported, otherwise download. */
export async function shareAthleteCard(input: {
  handle: string;
  week: number;
  format: AthleteCardShareFormat;
  locale: "en" | "pt";
  deps?: AthleteCardShareDeps;
}): Promise<"shared" | "downloaded" | "aborted"> {
  const fetchFn = input.deps?.fetch ?? fetch;
  const nav = input.deps?.navigator ?? (typeof navigator === "undefined" ? undefined : navigator);
  const download = input.deps?.download ?? downloadFile;
  const response = await fetchFn(athleteCardSharePath(input.handle, input.format, input.locale));
  if (!response.ok) throw new Error("card");
  const blob = await response.blob();
  const file = new File([blob], athleteCardShareFileName(input.handle, input.week, input.format), { type: "image/png" });
  const payload = { files: [file], title: file.name };
  if (nav?.canShare?.(payload) && nav.share) {
    try {
      await nav.share(payload);
      return "shared";
    } catch (error) {
      if (isAbortError(error)) return "aborted";
    }
  }
  download(file);
  return "downloaded";
}
