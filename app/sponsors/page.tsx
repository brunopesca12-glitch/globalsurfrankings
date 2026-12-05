import type { Metadata } from "next";
import Link from "next/link";
import { languageAlternates } from "@/lib/alternates";
import { longDate, SEASON_ONE } from "@/lib/seasons";

const seasonRange = `${longDate(SEASON_ONE.startsOn).replace(/ \d{4}$/, "")} to ${longDate(SEASON_ONE.endsOn)}`;

export const metadata: Metadata = {
  title: { absolute: "Founding Presenter — presenting Global Surf Rankings" },
  description: "What the Founding Presenter is and how to talk to GSR. Season One has no sponsor.",
  alternates: languageAlternates("/sponsors"),
};

export default function SponsorsPage() {
  return (
    <article className="mx-auto max-w-3xl px-5 py-10 md:py-14">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Sponsors</p>
      <h1 className="mt-2 font-serif text-4xl leading-tight md:text-5xl">Founding Presenter</h1>

      <section className="mt-10">
        <h2 className="font-serif text-3xl">What GSR is</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            GSR is the weekly global surf ranking by video submission. From age 13, a surfer enters for free, with a
            film of a wave, one per modality.
          </p>
          <p>
            See how it works for{" "}
            <Link href="/surfers" className="text-ocean hover:underline">
              surfers
            </Link>{" "}
            and in the{" "}
            <Link href="/rules" className="text-ocean hover:underline">
              rules
            </Link>
            .
          </p>
          <p>
            Season One runs from {seasonRange}. It is the league&apos;s first season: worldwide, free.
          </p>
          <p>Season One has no sponsor. Nothing here is an offer. There is no price, placement or exclusivity.
          </p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">What the Founding Presenter is</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            The Founding Presenter is the role that presents Global Surf Rankings. Whoever holds it does not own the
            league, the name, the platform, or the intellectual property.
          </p>
          <p>No Founding Presenter has been chosen; this page describes the role. There is no price list.</p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">What a Founding Presenter gets</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            <span className="font-medium text-ink">The seal.</span>{" "}
            <em>Global Surf Rankings presented by [your brand]</em>.
          </p>
          <p>
            <span className="font-medium text-ink">The visibility.</span> That signature travels with the league across
            the seven modalities, <Link href="/rules" className="text-ocean hover:underline">the four divisions</Link>, the World&apos;s Best Surfer crown, the Monday board, and the
            site&apos;s presentation.
          </p>
          <p>
            A sponsor does not receive registration or athlete data. That data is not a commercial benefit for any
            sponsor. The wave footage remains the athlete&apos;s; the league does not grant a
            sponsor a stand-alone advertising licence over an athlete&apos;s image.
          </p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">The audience</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            GSR&apos;s audience is the people who surf, the people who judge, and the people who follow the Monday
            board. Season One is the first season: there are no entrant, visit, or reach figures to publish yet, and
            this page does not show any.
          </p>
          <p>Anyone who enters Season One will receive the Founding Season seal. It is the ranking&apos;s founding season.</p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">How to talk to us</h2>
        <div className="mt-3 leading-relaxed text-ink/80">
          <p>
            To express interest, write to{" "}
            <a className="inline-flex min-h-11 items-center text-ocean hover:underline" href="mailto:partnerships@gsr.surf">
              partnerships@gsr.surf
            </a>
            . This is not an offer and creates no commitment on either side.
          </p>
        </div>
      </section>

      <nav aria-label="Also on GSR" className="mt-12 flex flex-wrap gap-x-4 gap-y-2 border-t border-line pt-6 text-sm">
        <Link href="/surfers" className="text-ocean hover:underline">
          Surfers
        </Link>
        <Link href="/judges" className="text-ocean hover:underline">
          Judges
        </Link>
        <Link href="/rules" className="text-ocean hover:underline">
          Rules
        </Link>
        <Link href="/terms" className="text-ocean hover:underline">
          Terms
        </Link>
        <Link href="/privacy" className="text-ocean hover:underline">
          Privacy
        </Link>
      </nav>
    </article>
  );
}
