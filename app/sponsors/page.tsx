import type { Metadata } from "next";
import Link from "next/link";
import { SponsorContact } from "@/components/SponsorContact";
import { longDate, SEASON_ONE } from "@/lib/seasons";

const seasonRange = `${longDate(SEASON_ONE.startsOn).replace(/ \d{4}$/, "")} to ${longDate(SEASON_ONE.endsOn)}`;

export const metadata: Metadata = {
  title: { absolute: "Founding Presenter — presenting Global Surf Rankings" },
  description: "What the Founding Presenter seat is, and how to talk to GSR about it.",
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
            film of a wave. From 13 to 17, only with a guardian&apos;s acceptance, and the profile is protected and
            private by default. Under-13s cannot open an account in Season One. Biggest Paddle-In Wave is open only to
            surfers 18 or older. Masters 40+ is the only age division. Waves in the same modality are judged by
            comparison, blind. The competition week runs in UTC: in Brazil, from Sunday at 21:00 to the following
            Sunday at 20:59. Boards drop every Monday at 12:00, Brasília time.
          </p>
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
            Founding Presenter is the league&apos;s presentation seat. Whoever holds it presents Global Surf Rankings —
            they do not own the league, the name, the platform, or the intellectual property.
          </p>
          <p>
            No seat has been sold. This page describes what the seat is, in showcase mode, for anyone who wants to
            talk. There is no price list. The sale of seats or recortes to sponsors starts only once there is formal
            invoicing (faturamento formal), not on day 1.
          </p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">What a Founding Presenter gets</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            <span className="font-medium text-ink">The seal.</span> The presentation lock-up:{" "}
            <em>Global Surf Rankings presented by [Founding Presenter]</em>.
          </p>
          <p>
            <span className="font-medium text-ink">The visibility.</span> That signature travels with the league across
            the seven modalities, the four divisions, the World&apos;s Best Surfer crown, the Monday board, and the
            site&apos;s presentation. If there is an end-of-season gala — only if it can be funded and confirmed — the
            presenter appears that night as well.
          </p>
          <p>
            The seat does not include registration or athlete data. That data is not a commercial benefit for any
            sponsor. The wave footage remains the athlete&apos;s and the filmer&apos;s; the league does not grant a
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
          <p>Anyone who enters Season One receives the Founding Season seal. It is the ranking&apos;s founding season.</p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">How to talk to us</h2>
        <div className="mt-3 leading-relaxed text-ink/80">
          <SponsorContact />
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
