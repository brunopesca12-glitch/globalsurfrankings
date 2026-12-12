import type { Metadata } from "next";
import { ART16_EN } from "@/lib/art16";
import { DraftTag } from "@/components/DraftTag";
import { languageAlternates } from "@/lib/alternates";
import Link from "next/link";

/**
 * JUDGE_PANEL = 7
 * The number stays in this comment while Q-02 is open. Do not render it.
 */

export const metadata: Metadata = {
  title: { absolute: "Judging at GSR" },
  description: "What a GSR judge does. Judges place each wave in a list.",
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
          <p>{ART16_EN} <DraftTag /></p>
          <p>You insert each new wave into your own list, without the surfer&apos;s name, and every 3 judgments you seal earn 1 entry, banked across the season. Judging closes on Sunday at 23:59 UTC−03.</p>
          <p>Boards drop every Monday at 12:00 UTC−03.</p>
        </div>
      </section>

      <section className="mt-8 md:mt-12">
        <h2 className="font-serif text-3xl">How judging works</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>Each judge inserts one new wave into their own list, without the surfer&apos;s name.</p>
          <p>
            Judging is part of entering. Every 3 judgments earn 1 entry, banked across the season: each wave you submit spends 1 credit and is held back from the weekly verdict while you have none. If there are no other waves you can judge yet, your wave is released without waiting. To count toward Monday&apos;s verdict, finish those placements by Sunday 23:59 UTC−03.
          </p>
          <p>A placement can be changed until Sunday 23:59 UTC−03. After that, it is final.</p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">What is expected</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-ink/80">
          <li>Do not give a wave a number.</li>
          <li>A judge must watch the whole of the longest wave being compared before confirming a place; until then, the confirm button counts down the seconds left.</li>
          <li>Judge independently. The wave&apos;s place comes from what is in the film, not from who is surfing.</li>
          <li>The verdict is published on Monday at 12:00 UTC−03.</li>
          <li>
            Declare ties you know about. Write to privacy@gsr.surf with the subject &apos;Ties&apos;. The system does not check family or sponsorship ties for you, so declare them before you judge. You judge what is presented and do not recuse.
          </li>
        </ul>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Independence and conflicts of interest</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            A judge is independent. A judge&apos;s score comes from how close their list is to Monday&apos;s result and from known-answer waves they insert — never from which way one placement went.
          </p>
          <p>The system never shows you a wave of your own, or a wave from the exact modality-and-division combination you have entered this season — you may judge every other combination. It does not check family or sponsorship ties. Declare a child or ward, a spouse or close relative, or a sponsorship, employment or representation tie to privacy@gsr.surf with the subject &apos;Ties&apos;. Judging the wave of someone you have such a tie with, without declaring it, means a ban. You judge what is presented and do not recuse.</p>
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
