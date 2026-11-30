import type { Metadata } from "next";
import Link from "next/link";
import { SponsorContact } from "@/components/SponsorContact";
import { languageAlternates } from "@/lib/alternates";
import { THEMES } from "@/lib/catalogue";
import { longDate, SEASON_ONE } from "@/lib/seasons";

const seasonRange = `${longDate(SEASON_ONE.startsOn).replace(/ \d{4}$/, "")} to ${longDate(SEASON_ONE.endsOn)}`;

export const metadata: Metadata = {
  title: { absolute: "Founding Presenter — presenting Global Surf Rankings" },
  description: "What the Founding Presenter is, and how to talk to GSR about it.",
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
            GSR is the weekly global surf ranking by video submission. From age 18, a surfer enters for free, with a
            film of a wave. Under-18s cannot open an account in Season One. Judges compare the waves. Submit your best
            wave each week, one per modality. A modality
            is its own contest, with its own board and its own points. The seven modalities are Best Tube, Best Aerial,
            Biggest Paddle-In Wave, Best Small-Wave Performance, Frontside Lines, Backside Lines, and Wave Pool. A week
            runs Monday to Sunday, UTC (Sunday 21:00 to Sunday 20:59, São Paulo time). Boards drop every Monday at 12:00
            São Paulo time.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            {THEMES.map((theme) => (
              <li key={theme.slug}>{theme.name}</li>
            ))}
          </ul>
          <p>
            Season One runs from {seasonRange}. It is the league&apos;s first season: worldwide, free, with no sponsor
            at launch.
          </p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">What the Founding Presenter is</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            Founding Presenter presents Global Surf Rankings. Whoever holds it does not own the league, the name, the
            platform, or the intellectual property.
          </p>
          <p>This page describes the Founding Presenter. There is no price list.</p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">What a Founding Presenter gets</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            <span className="font-medium text-ink">The seal.</span>{" "}
            <em>Global Surf Rankings presented by [Founding Presenter]</em>.
          </p>
          <p>
            A sponsor does not receive registration or athlete data. That data is not a commercial benefit for any
            sponsor. The wave footage remains the athlete&apos;s and the filmer&apos;s; the league does not grant a
            sponsor a stand-alone advertising licence over an athlete&apos;s image.
          </p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Where the brand appears</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            Season One runs from 1 January to 31 October 2027. It is worldwide, free, and opens with no sponsor. No
            presentation seat has been sold. So today no presenter brand appears on the product.
          </p>
          <p>
            When a Founding Presenter exists, it presents Global Surf Rankings with the signature{" "}
            <em>Global Surf Rankings presented by [Founding Presenter]</em>. This section will list, precisely, only the
            product surfaces where that signature has actually been built. Until the seal is in the product, this page
            does not point to a place where the brand already appears.
          </p>
          <p>
            What the product already does, with no presenter seal: the site header shows the league name (GSR · Global
            Surf Rankings); boards drop every Monday at 12:00 São Paulo time, across the seven modalities and the four
            divisions.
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
          <p>Anyone who enters Season One receives the Founding Season seal. It is the ranking&apos;s founding season.</p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">How to talk to us</h2>
        <div className="mt-3 leading-relaxed text-ink/80">
          <SponsorContact />
          <p className="mt-3">Sponsorship contracts will be signed only with a company yet to be incorporated.</p>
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
