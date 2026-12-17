"use client";

import { useState } from "react";
import { instagramShareCopy, runInstagramShare, shareCancel } from "@/lib/instagram-share";

/**
 * Beside Download. On a phone, the video file goes to the system share sheet when the browser can share files.
 * On a desktop, the file downloads and a short hint points at Instagram. Cancelling the sheet does not error.
 */
export function InstagramShare({
  href,
  fileName,
  locale,
  testId = "instagram-share",
  variant = "button",
}: {
  href: string;
  fileName: string;
  locale: string;
  testId?: string;
  variant?: "button" | "link";
}) {
  const t = instagramShareCopy(locale);
  const [hint, setHint] = useState(false);

  async function onShare() {
    setHint(false);
    const mobile = window.matchMedia?.("(pointer: coarse)").matches ?? false;
    let videoFile: File | null = null;
    if (mobile && typeof navigator.share === "function") {
      try {
        const response = await fetch(href);
        if (response.ok) {
          const blob = await response.blob();
          videoFile = new File([blob], fileName, { type: blob.type || "video/mp4" });
        }
      } catch {
        videoFile = null;
      }
    }
    try {
      const outcome = await runInstagramShare({
        mobile,
        file: videoFile,
        canShareFiles: videoFile != null && navigator.canShare?.({ files: [videoFile] }) === true,
        shareFiles: async () => {
          if (!videoFile) return;
          await navigator.share({ files: [videoFile], title: fileName, text: t.label });
        },
        download: () => triggerDownload(href, fileName),
      });
      if (outcome === "hint") setHint(true);
    } catch (error) {
      if (shareCancel(error)) return;
      setHint(true);
    }
  }

  const control =
    variant === "link" ? (
      <button type="button" onClick={onShare} data-testid={testId} className="text-ocean underline">
        {t.label}
      </button>
    ) : (
      <button
        type="button"
        onClick={onShare}
        data-testid={testId}
        className="inline-flex min-h-11 items-center rounded-lg border border-[#0b0d0e] bg-white px-5 text-[15px] font-bold tracking-wide text-[#0b0d0e]"
      >
        {t.label}
      </button>
    );

  return (
    <span className="inline-flex flex-col items-start align-middle">
      {control}
      {hint ? (
        <span role="status" data-testid={`${testId}-hint`} className="mt-2 max-w-xs text-[13px] font-normal normal-case tracking-normal text-[#59636a]">
          {t.hint}{" "}
          <a href="https://www.instagram.com/" target="_blank" rel="noreferrer" className="text-ocean underline">
            {t.open}
          </a>
        </span>
      ) : null}
    </span>
  );
}

function triggerDownload(href: string, fileName: string) {
  const link = document.createElement("a");
  link.href = href;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
