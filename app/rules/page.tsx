import type { Metadata } from "next";
import { FUTURE_THEMES, THEMES } from "@/lib/catalogue";
import { formatDate } from "@/lib/format";
import { readMinimumAge } from "@/lib/min-age";
import { MONEY_BLANK } from "@/lib/prize";
import { SEASON_ONE, mondayCount } from "@/lib/seasons";

export const metadata: Metadata = { title: "Rules" };

export default function RulesPage() {
  const adultsOnly = readMinimumAge() === 18;
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Protocol</p>
      <h1 className="mt-2 font-serif text-5xl">The rules execute themselves.</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink/80">
        GSR runs the competition in public. Surfers enter waves. Judges place them. Every Monday at noon,
        Brasília time, the places are published. The prize is season points and ranking status. Prize-money columns
        stay on the athlete and read {MONEY_BLANK} until a sponsor is affixed. No cash prize is offered.
      </p>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Season One</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          {formatDate(SEASON_ONE.startsOn)} to {formatDate(SEASON_ONE.endsOn)}. Seven modalities, each with four
          divisions: Open and Masters 40+, men&apos;s and women&apos;s. Each modality is its own weekly contest and
          runs {mondayCount(SEASON_ONE.startsOn, SEASON_ONE.endsOn)} weekly championships. One wave per week in each
          modality.{" "}
          {adultsOnly
            ? "Biggest Paddle-In Wave is open from age 18."
            : "Surfers under 18 enter six of the seven. Biggest Paddle-In Wave is open from age 18."}{" "}
          Your ten best
          weekly scores in that modality decide its season. Champions are crowned{" "}
          {SEASON_ONE.galaLabel}.
        </p>
        <ol className="mt-4 list-decimal space-y-2 pl-5">
          {THEMES.map((theme) => (
            <li key={theme.slug}>
              {theme.name}
              {theme.note ? <span className="text-ink/60"> — {theme.note}</span> : null}
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Original waves</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          Enter a wave that has never been posted on any social network or platform. One wave per week in each
          modality, including Wave Pool. The same file cannot be entered in two modalities. A file that matches an
          earlier entry is refused, including a copy that was saved again, trimmed, or cropped. Each modality has a
          shape: a pool wave belongs in Wave Pool, an ocean wave does not, a frontside line
          belongs in Frontside Lines, a backside line belongs in Backside Lines, an aerial needs an aerial, a tube
          needs a tube, Biggest Paddle-In Wave is paddle-in only with no tow-in and is judged on the biggest paddled
          wave by surfers who are 18 or older, and a small-wave performance stays small. The
          site watches frames from the file. A clear miss is refused. An unsure read is accepted and marked for the
          desk. Anyone signed in can report a wave that was already published. Uploads must be original, unpublished,
          current-season footage. Reposting an old or already published wave leads to a ban.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Place, then points</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          A wave does not get a score. A judge drops it into their own list, best at #1. Three sealed places from a
          panel make that panel&apos;s place: the middle one. The wave&apos;s place is the middle of the panels that
          reached three. An even split resolves toward the Champions panel. Below three, a panel abstains.
        </p>
        <p className="mt-3 leading-relaxed text-ink/80">
          You never place your own event, or a declared clubmate&apos;s. The screen does not show the surfer.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Points</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          Event points use 100 / 60 / 45 / 35 / 28 / 22 on the podium, then 12% through the top fifth, then 4% to every
          other entrant. The winner&apos;s base is 100 × √(S/100). A weekly score is that modality&apos;s points for
          the ISO week. Your ten best weekly scores in that modality decide its season. Monday&apos;s verdict is
          computed inside the modality.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Prize money</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          Season prize money and career earnings are shown for every athlete. With no sponsor affixed they read{" "}
          {MONEY_BLANK}. That blank is not a promise and not a balance. Entry is free. A pool verification toll can be
          switched on later; it is off. Nothing on this site is a cash prize.
        </p>
        <p className="mt-3 leading-relaxed text-ink/80">
          A public wallet address can be saved for a later season. It is not paid while prize money is unpublished.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Coming in future seasons</h2>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {FUTURE_THEMES.map((name) => (
            <li key={name} className="border border-line px-3 py-2 text-ink/70">
              {name}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
