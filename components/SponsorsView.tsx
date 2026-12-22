import Link from "next/link";
import { longDate, SEASON_ONE } from "@/lib/seasons";
import { SponsorsPitch } from "@/components/SponsorsPitch";
import type { SponsorSample } from "@/lib/sponsor-samples";

const seasonRange = `${longDate(SEASON_ONE.startsOn).replace(/ \d{4}$/, "")} to ${longDate(SEASON_ONE.endsOn)}`;


export function SponsorsView({ samples = [] }: { samples?: SponsorSample[] }) {
  return (
    <article className="mx-auto max-w-3xl px-5 py-10 md:py-14">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Global Surf Rankings</p>
      <h1 className="mt-2 font-serif text-4xl leading-tight md:text-5xl">Sponsors</h1>

      <SponsorsPitch locale="en" samples={samples} />

      {/* Bruno 09/12 10:11: the operational details (13–17, guardians) go to the page footer. */}
      <section className="mt-16 border-t border-line pt-10" data-testid="sponsors-details">
        <h2 className="font-serif text-3xl">The details</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            GSR is the weekly global surf ranking by video submission. A surfer, including a minor under 13, enters for free, with a
            film of a wave, and has the same experience and the same criteria as an adult. No account waits for a guardian. For ages 13 to 17, a guardian&apos;s email may be stored. Step-Off Tube, Big Wave Paddle-In and Big Wave Tow-In are open only to
            surfers 18 or older. Keeper is from 18. Sub-15 and sub-18 divisions stay. A judge under 18 never appears by name. Each judge inserts one new wave into their own list. Submit your best wave each week, one per modality. A modality
            is each contest judged on its own, with its own board and its own points. The seventeen modalities are Tube,
            Tube of Consequence, Step-Off Tube, Frontside Lines, Big Frontside Lines, Backside Lines, Big Backside Lines,
            Beach Break, Overhead Beach Break, Small Beach Break, Aerial, Big Wave Paddle-In, Big Wave Tow-In, Pool Tube,
            Pool Frontside Lines, Pool Backside Lines and Pool Aerial. Submissions close on Friday at 23:59 UTC. A wave submitted after that enters the following week. Judging closes on Sunday at 23:59 UTC. Boards drop
            every Monday at 12:00 UTC.
          </p>
          <p>
            Season One runs from {seasonRange}. It is the league&apos;s first season: worldwide, free.
          </p>
          <p>Season One has no sponsor. This page is not an offer and creates no commitment on either side. There is no price, placement or exclusivity.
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
          <p>No Founding Presenter has been chosen; this page describes the role. There is no price list.</p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">What a Founding Presenter gets</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            <span className="font-medium text-ink">The seal.</span>{" "}
            <em>Global Surf Rankings presented by Founding Presenter</em>.
          </p>
          <p>
            <span className="font-medium text-ink">The visibility.</span> That signature travels with the league across
            the seventeen modalities, <Link href="/rules" className="text-ocean hover:underline">the divisions</Link>, Global Surfer of the Year, the Monday board, and the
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
            Partnerships:{" "}
            <a className="inline-flex min-h-11 items-center text-ocean hover:underline" href="mailto:partnerships@gsr.surf">
              partnerships@gsr.surf
            </a>
          </p>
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
