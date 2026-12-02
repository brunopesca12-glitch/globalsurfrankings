import type { Metadata } from "next";
import { languageAlternates } from "@/lib/alternates";
import { THEMES } from "@/lib/catalogue";
import { formatDate } from "@/lib/format";
import { SEASON_ONE, longDate, mondayCount } from "@/lib/seasons";

export const metadata: Metadata = { title: "Rules", alternates: languageAlternates("/rules") };

export default function RulesPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Protocol</p>
      <h1 className="mt-2 font-serif text-5xl">The rules execute themselves.</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink/80">
        GSR runs the competition in public. Surfers enter waves. Judges compare the waves. Every Monday at 12:00 São
        Paulo time, the places are published. The ranking is season points and ranking status. Entry is free.
      </p>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Season One</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          {formatDate(SEASON_ONE.startsOn)} to {formatDate(SEASON_ONE.endsOn)}. Seven modalities, each with four
          divisions: Open and Masters 40+, men&apos;s and women&apos;s. Each modality is its own weekly contest and
          runs {mondayCount(SEASON_ONE.startsOn, SEASON_ONE.endsOn)} weekly championships. One wave per week in each
          modality. Biggest Paddle-In Wave is open from age 18. Your ten best
          weekly points in that modality decide its season. Champions are crowned after {longDate(SEASON_ONE.endsOn)}.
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
          The original camera file is required, whole and uncut. Enter a wave that has never been posted on any social network or platform. One wave per week in each
          modality, including Wave Pool. The same file cannot be entered in two modalities. A file that matches an
          earlier entry is refused, including a copy that was saved again, trimmed, or cropped. Each modality has a
          shape: a Wave Pool entry belongs in Wave Pool, an ocean wave does not, a frontside line
          belongs in Frontside Lines, a backside line belongs in Backside Lines, an aerial needs an aerial, a tube
          needs a tube, Biggest Paddle-In Wave is paddle-in only with no tow-in and is judged on the biggest paddled
          wave by surfers who are 18 or older, and a small-wave performance stays small. Every wave is accepted and
          goes to human review. An automatic check of frames from the file will be turned on later. If that check is
          not configured, the wave is still accepted and marked pending review. Anyone signed in can report a wave that was already published. Uploads must be original, unpublished,
          current-season footage. Reposting an old or already published wave leads to a ban.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Place, then points</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          A wave does not get a score. Judges compare the waves. The verdict is published on Monday at 12:00 São Paulo time.
          Each judgment can be undone once, until Sunday 20:59 (São Paulo time). After that, it is final.
        </p>
        <p className="mt-3 leading-relaxed text-ink/80">
          You do not judge the exact modality-and-division combination you have entered this season — you may judge every other combination — nor a wave of your own, a child or ward, a spouse or close relative, or anyone with whom you have a sponsorship, employment or representation tie. The operator filters your own wave and the modality-and-division combination you entered. For a child or ward, a spouse or close relative, or a sponsorship, employment or representation tie, the judge declares the tie and abstains from judging. The screen does not show the surfer.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">How to contest a result</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>The Monday verdict is the judges&apos; comparison. You cannot appeal a place because you disagree with how the waves were compared. That decision stands.</p>
          <p>What you can raise is an integrity issue: a wave that was already published, edited, generated, or entered without the right to enter it, or more than one account for the same person.</p>
          <p>Anyone signed in can report a wave that was already published, from the wave&apos;s page or from a comparison. A report is not a finding. If a review is opened, we may suspend the account while it is reviewed. Suspension is preventive. You then have seven days to write a defense at /account/defense, also linked from your profile. A recorded decision follows, with a written reason. A penalty without a record is not valid.</p>
          <p>A published place is not re-judged. It is only reviewed if fraud in the wave itself is proven.</p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Points</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          Event points use 100 / 60 / 45 / 35 / 28 / 22 on the podium, then 12% through the top fifth, then 4% to every
          other entrant. The winner&apos;s base is 100 × √(S/100). Weekly points are that modality&apos;s points for
          the week, from Monday 00:00 UTC until the next Monday 00:00 UTC (in São Paulo: Sunday 21:00 to the next Sunday 21:00). Your ten best weekly points in that modality decide its season. Standings update every Monday. Monday&apos;s verdict is
          computed inside the modality.
        </p>
      </section>

    </div>
  );
}
