import { playbackFor } from "@/lib/playback";

/**
 * Desk review player. Native controls, beginning to end, never mirrored.
 * The file is served only through the passkey admin route.
 */
export function ReviewWavePlayer({
  entryId,
  videoUrl,
  title,
}: {
  entryId: string;
  videoUrl: string;
  title: string;
}) {
  const playback = playbackFor(videoUrl);
  const file = playback.kind === "file" || videoUrl.startsWith("/media/entries/");
  if (file) {
    return (
      <video
        className="mt-3 aspect-video w-full max-w-xl bg-black object-contain"
        controls
        playsInline
        preload="metadata"
        src={`/admin/review/media/${encodeURIComponent(entryId)}`}
        data-testid="review-wave-player"
      >
        Play {title}
      </video>
    );
  }
  if (playback.kind === "embed") {
    return (
      <iframe
        className="mt-3 aspect-video w-full max-w-xl bg-black"
        src={playback.src}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        data-testid="review-wave-player"
      />
    );
  }
  return (
    <p className="mt-3 text-sm text-ink/70" data-testid="review-wave-unplayable">
      This wave cannot be played here.
    </p>
  );
}
