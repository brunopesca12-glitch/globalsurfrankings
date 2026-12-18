import { HOME_SHOWCASE_ID } from "@/lib/showcase-file";

/** Art. 32 file. The watermark and the surfer line are already in the picture. */
export const SHOWCASE_ENVELOPE_SRC = `/media/showcase/pool?id=${HOME_SHOWCASE_ID}`;

/**
 * A wave video outside the judging screen.
 * No playback bar, no caption, no banner, no transform. The file is not flipped.
 */
export function EnvelopedVideo({ src, testId }: { src: string; testId: string }) {
  return (
    <video
      data-testid={testId}
      data-enveloped="art32"
      src={src}
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      className="aspect-video h-full w-full object-cover"
    />
  );
}
