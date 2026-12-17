import { InstagramShare } from "@/components/InstagramShare";
import { WavePlayer } from "@/components/WavePlayer";
import { EnvelopeRefresh } from "@/components/owner/EnvelopeRefresh";
import type { EnvelopeCaption } from "@/lib/envelope";
import { myWaveCopy, myWaveDownload, myWavePlayback, myWaveStatusKind } from "@/lib/my-wave";

/**
 * The owner's view of one wave on /my-waves: status, the enveloped player, and download as soon as the envelope exists.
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
      {playback.kind === "preparing" ? (
        <div data-testid="my-wave-preparing" className="max-w-[720px] rounded-[10px] border border-[#d9dde0] bg-[#f4f6f6] p-4">
          <p className="text-sm text-[#0b0d0e]">{t.preparing}</p>
          <EnvelopeRefresh />
        </div>
      ) : null}
      {playback.kind === "enveloped" ? (
        <div className="max-w-[720px]">
          <div className="relative overflow-hidden rounded-[10px]" data-testid="my-wave-player">
            <WavePlayer
              url={playback.src}
              title={title}
              surfPoster={playback.surfPoster}
            />
          </div>
          <p className="mt-2 text-[13px] text-[#59636a]">
            {t.watchLead}
          </p>
        </div>
      ) : null}
      {download.kind === "ready" ? (
        <div data-testid="my-wave-download-block">
          <p data-testid="my-wave-download-caption" className="mb-2 text-sm text-[#0b0d0e]">
            <span className="font-semibold">{caption.name}</span>
            {caption.spot ? ` · ${caption.spot}` : ""}
          </p>
          <div data-testid="my-wave-actions" className="flex flex-wrap items-center gap-2">
            <a
              href={download.href}
              download={download.fileName}
              data-testid="my-wave-download"
              className="inline-flex min-h-11 items-center rounded-lg bg-[#c8ff3d] px-5 text-[15px] font-bold tracking-wide text-[#0b0d0e]"
            >
              {t.download}
            </a>
            <InstagramShare href={download.href} fileName={download.fileName} locale={locale} testId="my-wave-instagram" />
          </div>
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
