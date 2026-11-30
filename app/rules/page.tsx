import type { Metadata } from "next";
import { languageAlternates } from "@/lib/alternates";
import { THEMES } from "@/lib/catalogue";
import { formatDate } from "@/lib/format";
import { SEASON_ONE, mondayCount } from "@/lib/seasons";
import { maxUploadBytes, uploadLimitLabel } from "@/lib/upload-limit";

export const metadata: Metadata = { title: "Rules", alternates: languageAlternates("/rules") };

export default function RulesPage() {
  const cap = uploadLimitLabel(maxUploadBytes());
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
          The original camera file is required, whole and uncut. Keep it under {cap}. Enter a wave that has never been posted on any social network or platform. One wave per week in each
          modality, including Wave Pool. The same file cannot be entered in two modalities. A file that matches an
          earlier entry is refused, including a copy that was saved again, trimmed, or cropped. Each modality has a
          shape: a Wave Pool entry belongs in Wave Pool, an ocean wave does not, a frontside line
          belongs in Frontside Lines, a backside line belongs in Backside Lines, an aerial needs an aerial, a tube
          needs a tube, Biggest Paddle-In Wave is paddle-in only with no tow-in and is judged on the biggest paddled
          wave by surfers who are 18 or older, and a small-wave performance stays small. The
          site watches frames from the file. A clear miss is refused. An unsure read is accepted and marked for
          review. Anyone signed in can report a wave that was already published. Uploads must be original, unpublished,
          current-season footage. Reposting an old or already published wave leads to a ban.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Place, then points</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          A wave does not get a score. Judges compare the waves. The verdict is published on Monday at 12:00 São Paulo time.
          How a result stands will be published here before the season opens.
        </p>
        <p className="mt-3 leading-relaxed text-ink/80">
          In a week you compete, you judge only other modalities and other divisions. You do not place your own wave, a
          wave from your crew, or a declared clubmate&apos;s. The screen does not show the surfer.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Points</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          Event points use 100 / 60 / 45 / 35 / 28 / 22 on the podium, then 12% through the top fifth, then 4% to every
          other entrant. The winner&apos;s base is 100 × √(S/100). A weekly score is that modality&apos;s points for
          the week (Monday to Sunday, UTC, which is Sunday 21:00 to Sunday 20:59, São Paulo time). Your ten best weekly scores in that modality decide its season. Standings update every Monday. Monday&apos;s verdict is
          computed inside the modality.
        </p>
        <p className="mt-3 leading-relaxed text-ink/80">
          With 100 surfers already placed in the division, the winner&apos;s base is 100 × √(100/100), which is 100.
          First scores 100, second 60, third 45, and sixth 22. The top fifth is the first 20 places, so places 7
          through 20 score 12. Everyone from 21st through 100th scores 4.
        </p>
      </section>

    </div>
  );
}
