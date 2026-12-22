import type { Metadata } from "next";
import { languageAlternates } from "@/lib/alternates";
import Link from "next/link";
import { THEMES } from "@/lib/catalogue";
import { SEASON_ONE, longDate, mondayCount } from "@/lib/seasons";
import { auth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { HowItWorksDemo, HowItWorksLayers } from "@/components/HowItWorksLayers";
import { HOME_VIDEOS, YouTubeEmbed } from "@/components/YouTubeEmbed";
import { JUDGING_RULE_EN } from "@/lib/desktop-ux";
import { rankingDivisions } from "@/lib/ranking-divisions";

export const metadata: Metadata = { title: "How it works", alternates: languageAlternates("/how-it-works") };

export default async function HowItWorksPage() {
  const session = await auth().catch(() => null);
  return (
    <>
      <section className="bg-ocean text-paper">
        <div className="mx-auto max-w-6xl px-5 py-16 md:py-24">
          <p className="text-xs uppercase tracking-[0.28em] text-sand">
            Season One · {formatDate(SEASON_ONE.startsOn)} – {formatDate(SEASON_ONE.endsOn)} · {SEASON_ONE.galaLabel}
          </p>
          <h1 className="mt-6 max-w-4xl font-serif text-6xl leading-[0.92] md:text-8xl">The best wave wins.</h1>
          <p className="mt-8 max-w-2xl text-lg leading-relaxed text-paper/85">
            An asynchronous independent surf circuit. Seventeen modalities, six divisions, men&apos;s and women&apos;s, weekly champions, a verdict every Monday at 12:00 UTC. You film the wave, you
            enter it, and it receives a place. Entry is free.
            </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/ranking" className="bg-paper px-5 py-3 text-ocean">
              See the rankings
            </Link>
            {session?.user ? (
              <Link href="/enter" className="border border-paper/40 px-5 py-3">
                Enter a wave
              </Link>
            ) : (
              <Link href="/sign-up" className="border border-paper/40 px-5 py-3">
                Create an athlete account
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="border-b border-line">
        <div className="mx-auto grid max-w-6xl md:grid-cols-2">
          {[
            ["Free", "Entry is free. No membership. Every 3 judgments you seal earn 1 entry, banked across the season."],
            ["Points", `Season points open on ${longDate(SEASON_ONE.startsOn)}.`],
          ].map(([title, body]) => (
            <div key={title} className="border-line px-5 py-10 md:border-r md:last:border-r-0">
              <p className="font-serif text-5xl text-ocean">{title}</p>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink/75">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-12 px-5 py-16 md:grid-cols-2">
        <div>
          <h2 className="font-serif text-4xl">A modality is its own tournament.</h2>
          <p className="mt-4 leading-relaxed text-ink/80">
            At GSR, a modality is a tournament: one dimension of surfing, with its own board and its own points, open
            every week from {formatDate(SEASON_ONE.startsOn)} to {formatDate(SEASON_ONE.endsOn)}. One wave per week in
            each modality. Submit your best wave each week, one per modality. Your ten best weekly points in that
            modality decide its season. The wave may have been ridden anywhere.
          </p>
          <p className="mt-4 leading-relaxed text-ink/80">
            Each judge inserts one new wave into their own list.
          </p>
          <p className="mt-4 leading-relaxed text-ink/80">{JUDGING_RULE_EN}</p>
        </div>
        <blockquote className="border-l-2 border-gold pl-6">
          <p className="font-serif text-3xl leading-snug">&ldquo;A wave does not receive a score. It receives a place.&rdquo;</p>
        </blockquote>
      </section>

      <section className="bg-foam">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-serif text-4xl">
              Seventeen modalities. Six divisions, men&apos;s and women&apos;s.
              </h2>
            <Link href="/calendar" className="text-sm text-ocean">
              Full calendar
            </Link>
          </div>
          <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {THEMES.map((theme) => (
              <li key={theme.slug} className="border border-line bg-paper px-4 py-3">
                <p className="text-xs uppercase tracking-widest text-gold">
                  {mondayCount(SEASON_ONE.startsOn, SEASON_ONE.endsOn)} weeks
                </p>
                <p className="mt-1 font-medium">{theme.name}</p>
              </li>
            ))}
          </ol>
          <ul className="mt-8 flex flex-wrap gap-2 text-sm">
            {rankingDivisions("en").map((division) => (
              <li key={division.id} className="border border-line bg-paper px-3 py-1">
                {division.label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <HowItWorksLayers locale="en" />

      <section className="border-t border-line">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="font-serif text-4xl">Sponsors, surfers, judges</h2>
          <p className="mt-4 max-w-2xl leading-relaxed text-ink/80">
            The questions each of you would otherwise have to ask, including the{" "}
            <Link href="/terms" className="text-ocean">
              Terms
            </Link>{" "}
            and the{" "}
            <Link href="/privacy" className="text-ocean">
              Privacy Policy
            </Link>
            .
          </p>
          <ul className="mt-6 flex flex-wrap gap-3 text-sm">
            <li>
              <Link href="/sponsors" className="border border-ocean px-4 py-2 text-ocean">
                Sponsors
              </Link>
            </li>
            <li>
              <Link href="/surfers" className="border border-ocean px-4 py-2 text-ocean">
                Surfers
              </Link>
            </li>
            <li>
              <Link href="/judges" className="border border-ocean px-4 py-2 text-ocean">
                Judges
              </Link>
            </li>
            <li>
              <Link href="/faq" className="border border-ocean px-4 py-2 text-ocean">
                FAQ
              </Link>
            </li>
          </ul>
        </div>
      </section>

      <section id="watch" className="mx-auto max-w-3xl px-5 py-12">
        <h2 className="font-serif text-4xl">Watch how it works · 60 s</h2>
        <div className="mt-6">
          <YouTubeEmbed testId="how-it-works-60" id={HOME_VIDEOS.howItWorks} title="Watch how it works · 60 s" />
        </div>
      </section>

      <HowItWorksDemo locale="en" />
    </>
  );
}
