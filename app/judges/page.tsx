import type { Metadata } from "next";
import Link from "next/link";

/**
 * JUDGE_PANEL = 7
 * The number stays in this comment while Q-02 is open. Do not render it.
 */

export const metadata: Metadata = {
  title: { absolute: "Judging at GSR" },
  description: "What a GSR judge does, and how applications will open.",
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
            At GSR, a wave does not receive a score: it receives a place. The judge compares waves in the same modality
            and the same division and puts them in order, from the best on down.
          </p>
          <p>
            Judging is blind: the screen does not show the surfer&apos;s name. A judge never judges their own wave, or
            a wave from someone they have a tie to. Only the aggregated result is published; the individual vote is
            not attributed in public.
          </p>
          <p>
            The competition week runs in UTC: in Brazil, from Sunday at 21:00 to the following Sunday at 20:59. Boards
            drop every Monday at 12:00, Brasília time, from those comparisons.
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
          <li>Compare, don&apos;t score. Place the wave in your order; do not give it a number.</li>
          <li>Judge blind and independently. The wave&apos;s place comes from what is in the film, not from who is surfing.</li>
          <li>Work through the week&apos;s comparisons, so the verdict can be published on Monday at 12:00 (São Paulo).</li>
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
            <li>yours, or from a contest you are competing in that same week;</li>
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

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Who can apply</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            The door is not only for people who compete. The minimum age is 13. Under-13s cannot open an account in
            Season One. If you can judge surfing independently and can work through the week&apos;s queue, you can
            apply.
          </p>
          <p>
            From 13 to 17, judging is only with a guardian&apos;s acceptance for that purpose, and with a profile that
            is protected and private by default. The rule on who judges a minor&apos;s wave may still be tightened
            before opening; the flow should follow what is published in the{" "}
            <Link href="/terms" className="text-ocean hover:underline">
              Terms
            </Link>
            .
          </p>
        </div>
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
        <Link href="/privacy" className="text-ocean hover:underline">
          Privacy
        </Link>
      </nav>
    </article>
  );
}
