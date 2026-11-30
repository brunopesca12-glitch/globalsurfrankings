import type { Metadata } from "next";
import { languageAlternates } from "@/lib/alternates";
import Link from "next/link";

/**
 * JUDGE_PANEL = 7
 * The number stays in this comment while Q-02 is open. Do not render it.
 */

export const metadata: Metadata = {
  title: { absolute: "Judging at GSR" },
  description: "What a GSR judge does, and how applications will open.",
  alternates: languageAlternates("/judges"),
};

export default function JudgesPage() {
  return (
    <article className="mx-auto max-w-3xl px-5 py-10 md:py-14">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Judges</p>
      <h1 className="mt-2 font-serif text-4xl leading-tight md:text-5xl">Judging at GSR</h1>

      <section className="mt-10">
        <h2 className="font-serif text-3xl">What a GSR judge does</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            Judges compare the waves in the same modality. The judge does not see the surfer&apos;s name.
          </p>
          <p>
            Judging is blind: the screen does not show the surfer&apos;s name. A judge never judges their own wave, or
            a wave from someone they have a tie to. Only the aggregated result is published; the individual vote is
            not attributed in public.
          </p>
          <p>
            A week runs Monday to Sunday, UTC (Sunday 21:00 to Sunday 20:59, São Paulo time). Boards drop every Monday at 12:00 São Paulo time.
          </p>
          <p>
            Comparisons are checked for consistency. A judge who reverses the same pair, or whose places sit far from
            the Monday result, is reviewed. Votes that move together across judges, in a pattern the films do not
            support, are treated as possible collusion and reviewed the same way. That review does not publish a
            finding, and it does not by itself move a surfer&apos;s place.
          </p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">How a result stands</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            Judges compare the waves, blind. How many judges compare a wave, and the rule for when a result stands,
            will be published in the{" "}
            <Link href="/rules" className="text-ocean hover:underline">
              Rules
            </Link>{" "}
            before opening.
          </p>
          <p>
            Surfers who compete also help judge other waves — it is part of entering the circuit. This page is for
            anyone who wants to apply to judge, whether or not they compete.
          </p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">What is expected</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-ink/80">
          <li>Judges compare the waves. Do not give a wave a number.</li>
          <li>Judge blind and independently. The wave&apos;s place comes from what is in the film, not from who is surfing.</li>
          <li>The verdict is published on Monday at 12:00 São Paulo time.</li>
          <li>Accept the Judge Terms when they are presented in the application flow.</li>
          <li>
            Declare ties you know about, and recuse yourself from a comparison if you recognise a conflict. Recusal is
            not penalised.
          </li>
        </ul>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Independence and conflicts of interest</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            A judge is independent. Reputation comes from the volume of judgements and from agreement with the result —
            never from the direction of a vote.
          </p>
          <p>There is a conflict, and the comparison must be recused, when the wave is:</p>
          <ul className="list-disc space-y-2 pl-5">
            <li>yours. In a week you compete, you judge only other modalities and other divisions;</li>
            <li>from your crew, or a declared clubmate;</li>
            <li>filmed by you, or credited to you;</li>
            <li>from someone for whom you are a guardian, spouse, partner, or close relative;</li>
            <li>from someone with whom you have a sponsorship, employment, or commercial-representation relationship.</li>
          </ul>
          <p>
            Judging when you know there is a conflict is a breach. If the screen does not show the tie and you
            recognise it, recuse yourself.
          </p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">How to apply</h2>
        <p className="mt-3 leading-relaxed text-ink/80">Judge applications will be announced on this page.</p>
      </section>

      <nav aria-label="Also on GSR" className="mt-12 flex flex-wrap gap-x-4 gap-y-2 border-t border-line pt-6 text-sm">
        <Link href="/sponsors" className="text-ocean hover:underline">
          Sponsors
        </Link>
        <Link href="/surfers" className="text-ocean hover:underline">
          Surfers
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
