import { envelopeCopy, envelopeDownloadName, envelopedMediaHref } from "@/lib/envelope";

/**
 * Download icon over a public player that plays the enveloped copy (Kai 08/12 21:23, Bruno on the phone).
 * HTML/CSS overlay only; downloads envelopedPath through /media/entries/[id]/enveloped?download=1.
 * Sits in the bottom-left, to the right of the burned-in lower third (which ends at ~20–27 % of the width),
 * on the same band as the name/spot, above the native control bar (bottom ~9 % of the player).
 */
export function EnvelopeDownload({
  entryId,
  slug,
  locale,
}: {
  entryId: string;
  slug: string;
  locale: string;
}) {
  const label = envelopeCopy(locale).download;
  return (
    <a
      href={envelopedMediaHref(entryId, true)}
      download={envelopeDownloadName(slug, entryId)}
      aria-label={label}
      title={label}
      data-testid="envelope-download"
      className="absolute bottom-[9%] left-[29%] z-[3] flex h-7 w-7 items-center justify-center rounded-full bg-[#0b2e4f]/85 text-[#f5f1e8] shadow ring-1 ring-[#d8c3a0]/80 hover:bg-[#0b2e4f] md:h-9 md:w-9"
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4 md:h-5 md:w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 4v11" />
        <path d="m7 10 5 5 5-5" />
        <path d="M5 20h14" />
      </svg>
    </a>
  );
}
