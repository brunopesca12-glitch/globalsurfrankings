/**
 * Embedded YouTube video (Bruno 12/12 15:32–15:45, ordem item 4): privacy-enhanced host, lazy, never autoplay.
 * The two ids are the unlisted videos of the Global Surf Rankings channel named in the order.
 */
export const HOME_VIDEOS = {
  howItWorks: "usqp0f6_xaw",
  howJudging: "6Z91uSAVOD0",
  howSponsorship: "L2Li5sLPi8k",
} as const;

export const SPONSORSHIP_VIDEO_TITLE = "How Sponsorship Works";

const ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

/** youtube-nocookie embed address. No autoplay, no related videos from other channels. */
export function youtubeEmbedSrc(id: string): string {
  if (!ID_PATTERN.test(id)) throw new Error("Not a YouTube video id");
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1`;
}

export function YouTubeEmbed({
  id,
  title,
  testId,
  caption,
  captionClass = "text-paper/85",
}: {
  id: string;
  title: string;
  testId: string;
  caption?: string;
  captionClass?: string;
}) {
  return (
    <figure data-testid={testId} data-video-embed="youtube" className="min-w-0">
      <div className="relative aspect-video w-full overflow-hidden rounded-[10px] border border-[#d9dde0] bg-black">
        <iframe
          className="absolute inset-0 h-full w-full"
          src={youtubeEmbedSrc(id)}
          title={title}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
      <figcaption className={`mt-2 text-[13px] ${captionClass}`}>{caption ?? title}</figcaption>
    </figure>
  );
}
