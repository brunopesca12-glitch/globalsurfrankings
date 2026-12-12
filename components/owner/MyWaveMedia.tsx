import { WavePlayer } from "@/components/WavePlayer";
import type { EnvelopeCaption } from "@/lib/envelope";
import { myWaveCopy, myWaveDownload, myWavePlayback, myWaveStatusKind } from "@/lib/my-wave";

/**
 * The owner's view of one wave on /my-waves: status, the enveloped player, DOWNLOAD / POST once ranked.
 * Owner only: /media/entries/[id] serves the original to its owner, /media/entries/[id]/enveloped serves the envelope.
 */
export function MyWaveMedia({
  locale,
  entry,
  slug,
  title,
  caption,
  envelopedPath,
}: {
  locale: "en" | "pt";
  entry: { id: string; status: "SUBMITTED" | "PLACED"; reviewStatus: "CLEAR" | "PENDING_REVIEW"; videoUrl: string | null };
  slug: string;
  title: string;
  caption: EnvelopeCaption;
  envelopedPath: string | null;
}) {
  const t = myWaveCopy(locale);
  const kind = myWaveStatusKind(entry);
  const playback = myWavePlayback({ entryId: entry.id, original: entry.videoUrl, envelopedPath, status: kind });
  const download = myWaveDownload({ entryId: entry.id, slug, status: kind, envelopedPath });

  return (
    <div data-testid="my-wave" data-status={kind} data-playback={playback.kind} className="mt-3 space-y-3">
      <p>
        <span
          data-testid="my-wave-status"
          className={`inline-flex min-h-8 items-center rounded-full border px-3 text-[13px] font-semibold ${
            kind === "ranked" ? "border-[#3f6b00] bg-[#f3fbe2] text-[#3f6b00]" : "border-[#d9dde0] bg-[#f4f6f6] text-[#0b0d0e]"
          }`}
        >
          {t.status[kind]}
        </span>
      </p>
      {kind === "in-review" ? <p className="text-sm text-[#59636a]">{t.inReviewNote}</p> : null}
      {playback.kind !== "none" ? (
        <div className="max-w-[720px]">
          <div className="relative overflow-hidden rounded-[10px]" data-testid="my-wave-player">
            <WavePlayer
              url={playback.src}
              title={title}
              surfPoster={playback.kind === "enveloped" ? playback.surfPoster : null}
            />
            {playback.kind === "preview" ? (
              <div aria-hidden className="pointer-events-none absolute inset-0" data-testid="my-wave-envelope-preview">
                <span className="absolute right-2 top-2 rounded bg-black/55 px-1.5 py-0.5 font-serif text-[11px] tracking-wide text-white md:text-[13px]">
                  GSR
                </span>
                <div className="absolute bottom-[16%] left-2 max-w-[70%] rounded bg-black/60 px-2 py-1 text-white md:left-3">
                  <p className="text-[9px] font-semibold uppercase tracking-wider md:text-[11px]">{caption.tag}</p>
                  <p className="text-[12px] leading-tight md:text-[15px]">{caption.name}</p>
                  {caption.spot ? <p className="text-[10px] text-white/80 md:text-[12px]">{caption.spot}</p> : null}
                </div>
              </div>
            ) : null}
          </div>
          <p className="mt-2 text-[13px] text-[#59636a]">
            {t.watchLead} {playback.kind === "preview" ? `${t.previewTag}. ${t.previewNote}` : ""}
          </p>
        </div>
      ) : null}
      {download.kind === "ready" ? (
        <div data-testid="my-wave-download-block">
          <a
            href={download.href}
            download={download.fileName}
            data-testid="my-wave-download"
            className="inline-flex min-h-11 items-center rounded-lg bg-[#c8ff3d] px-5 text-[15px] font-bold tracking-wide text-[#0b0d0e]"
          >
            {t.download}
          </a>
          <p className="mt-2 text-[13px] text-[#59636a]">{t.downloadHelp}</p>
        </div>
      ) : null}
      {download.kind === "waiting" ? (
        <p data-testid="my-wave-download-waiting" className="text-sm text-[#59636a]">
          {t.downloadWaiting}
        </p>
      ) : null}
      <p className="text-[12px] text-[#59636a]">{t.judgesNote}</p>
    </div>
  );
}
