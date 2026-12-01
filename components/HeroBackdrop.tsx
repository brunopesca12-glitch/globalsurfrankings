import { existsSync } from "node:fs";
import path from "node:path";

/**
 * Hero slot. To use a real clip, add public/hero/hero.mp4 and a still at
 * public/hero/hero.jpg, then rebuild. Until those files exist, this renders
 * the drawn gradient and wave. prefers-reduced-motion hides the video and
 * shows the poster.
 */
const VIDEO = "/hero/hero.mp4";
const POSTER = "/hero/hero.jpg";

function present(file: string): boolean {
  return existsSync(path.join(process.cwd(), "public", file));
}

export function HeroBackdrop() {
  const video = present("hero/hero.mp4");
  const poster = present("hero/hero.jpg");
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute inset-0 bg-gradient-to-br from-[#0d3a48] via-[#14343a] to-[#07161c]" />
      {video ? (
        <video
          className="absolute inset-0 h-full w-full object-cover motion-reduce:hidden"
          src={VIDEO}
          poster={poster ? POSTER : undefined}
          autoPlay
          muted
          loop
          playsInline
        />
      ) : null}
      {poster ? (
        <div
          className="absolute inset-0 hidden bg-cover bg-center motion-reduce:block"
          style={{ backgroundImage: `url(${POSTER})` }}
        />
      ) : null}
    </div>
  );
}

/** Drawn wave in its own band, under the hero copy. It does not cover the type. */
export function HeroWave() {
  return (
    <svg className="block h-full w-full text-foam/85" viewBox="0 0 1440 200" preserveAspectRatio="none" aria-hidden="true">
      <path fill="currentColor" d="M0 70c180-70 320-70 500 0s320 70 500 0 280-60 440 0v130H0z" />
      <path className="text-paper/35" fill="currentColor" d="M0 120c200-45 340-45 520 0s300 45 500 0 260-40 420 0v80H0z" />
    </svg>
  );
}
