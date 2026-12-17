import Link from "next/link";
import { WaveClip } from "@/components/WaveClip";
import { SHOWCASE_SURFER } from "@/lib/desktop-ux";
import type { Locale } from "@/lib/locale-path";
import type { PoolClip } from "@/lib/showcase-pool";

export function HomeHero({
  locale,
  clip,
  queueOpen,
}: {
  locale: Locale;
  clip: PoolClip | null;
  queueOpen: boolean;
}) {
  const pt = locale === "pt";
  const judgeHref = pt ? "/pt/judge" : "/judge";
  const submitHref = pt ? "/pt/judge?intent=submit" : "/judge?intent=submit";
  const watchHref = pt ? "/pt/how-it-works#watch" : "/how-it-works#watch";
  const primary = queueOpen
    ? { href: judgeHref, label: pt ? "Julgar" : "Judge" }
    : { href: submitHref, label: pt ? "Enviar sua onda" : "Submit your wave" };
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-12 md:grid-cols-2 md:py-20" data-testid="home-hero">
      <div>
        <h1 className="font-serif text-4xl leading-[0.95] md:text-6xl">
          {pt
            ? "ONDA A ONDA, SEMANA A SEMANA. O MUNDO DO SURFE, SE RANQUEANDO."
            : "WAVE BY WAVE, WEEK BY WEEK. THE WORLD OF SURFING, RANKING ITSELF."}
        </h1>
        <p className="mt-6 max-w-md text-lg text-[#59636a]">
          {pt ? "Surfistas julgam surfistas. Julgue três ondas e depois envie a sua." : "Surfers judge surfers. Judge three waves, then submit yours."}
        </p>
        <Link
          href={primary.href}
          data-testid="home-judge-cta"
          className="mt-8 inline-flex min-h-14 items-center bg-[#c8ff3d] px-8 text-lg font-bold text-[#0b0d0e]"
        >
          {primary.label}
        </Link>
        <p className="mt-4 flex flex-col gap-2 text-sm">
          <Link href={watchHref} data-testid="home-watch">
            {pt ? "▶ Veja como funciona · 60 s" : "▶ Watch how it works · 60 s"}
          </Link>
          <Link href={submitHref} data-testid="home-submit">
            {pt ? "Enviar sua onda →" : "Submit your wave →"}
          </Link>
        </p>
      </div>
      <figure className="relative overflow-hidden bg-[#0b0d0e]" data-testid="home-wave">
        {clip ? (
          <WaveClip
            src={clip.src}
            autoPlay
            muted
            loop
            playsInline
            className="aspect-video w-full object-cover"
            data-testid="home-pool-video"
          />
        ) : (
          <div className="flex aspect-video items-end bg-[#16324a] p-4 text-white" data-testid="home-pool-fallback">
            <p>Pool Ride</p>
          </div>
        )}
        <figcaption className="absolute bottom-3 left-3 bg-black/60 px-2 py-1 text-sm text-white" data-testid="home-surfer">
          {SHOWCASE_SURFER}
          <span className="ml-2 text-white/70">Pool Ride</span>
        </figcaption>
      </figure>
    </section>
  );
}
