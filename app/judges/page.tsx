import type { Metadata } from "next";
import { languageAlternates } from "@/lib/alternates";
import Link from "next/link";

/**
 * JUDGE_PANEL = 7
 * The number stays in this comment while Q-02 is open. Do not render it.
 */

export const metadata: Metadata = {
  title: { absolute: "Judging at GSR" },
  description: "What a GSR judge does. Judges compare the waves.",
  alternates: languageAlternates("/judges"),
};

export default function JudgesPage() {
  return (
    <article className="mx-auto max-w-3xl px-5 pt-6 pb-10 md:py-14">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Judges</p>
      <h1 className="mt-2 font-serif text-4xl leading-tight md:text-5xl">Judging at GSR</h1>

      <section className="mt-8 md:mt-10">
        <h2 className="font-serif text-3xl">What a GSR judge does</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>Only the aggregated result is published; the individual vote is not attributed in public.</p>
          <p>You compare the waves blind and seal 3 judgments for each wave you enter, by Sunday 20:59 (Brasília time, UTC−3).</p>
          <p>
            A week runs from Monday 00:00 UTC until the next Monday 00:00 UTC (in São Paulo: Sunday 21:00 to the next Sunday 21:00). Boards drop every Monday at 12:00 São Paulo time.
          </p>
        </div>
      </section>

      <section className="mt-8 md:mt-12">
        <h2 className="font-serif text-3xl">How judging works</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>Judges compare the waves, blind.</p>
          <p>
            Judging is part of entering. Each wave you submit is held back from the weekly verdict until you have sealed three judgments for that wave. If there are no other waves you can judge yet, your wave is released without waiting. To count toward Monday&apos;s verdict, finish those judgments by Sunday 20:59 (São Paulo time).
          </p>
          <p>Each judgment can be undone once, until Sunday 20:59 (São Paulo time). After that, it is final.</p>
          <p>In an internal test with sample clips on 30 November 2026, a full week of 32 comparisons took 44–49 minutes; real weeks may vary.</p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">What is expected</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-ink/80">
          <li>Do not give a wave a number.</li>
          <li>Judge independently. The wave&apos;s place comes from what is in the film, not from who is surfing.</li>
          <li>The verdict is published on Monday at 12:00 São Paulo time.</li>
          <li>
            Declare ties you know about. Write to privacy@gsr.surf with the subject &apos;Ties&apos;. The system does not check family or sponsorship ties for you, so declare them before you judge. You judge what is presented and do not recuse.
          </li>
        </ul>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Independence and conflicts of interest</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            A judge is independent. A judge&apos;s score comes from how close their ranking is to Monday&apos;s result and from check comparisons with a known answer — never from the direction of a vote.
          </p>
          <p>The system never shows you a wave of your own, or a wave from the exact modality-and-division combination you have entered this season — you may judge every other combination. It does not check family or sponsorship ties. Declare a child or ward, a spouse or close relative, or a sponsorship, employment or representation tie to privacy@gsr.surf with the subject &apos;Ties&apos;. You judge what is presented and do not recuse.</p>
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
