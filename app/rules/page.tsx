import type { Metadata } from "next";
import { JUDGING_RULE_EN } from "@/lib/desktop-ux";
import { languageAlternates } from "@/lib/alternates";
import { JudgesGuide } from "@/components/JudgesGuide";
import { OfficialConstitution } from "@/components/OfficialConstitution";
import { JudgeRights, SurferRights } from "@/components/RulesRights";
import { SurfersGuide } from "@/components/SurfersGuide";
import { THEMES } from "@/lib/catalogue";
import { UPLOAD_RULES } from "@/lib/constitution";
import { formatDate } from "@/lib/format";
import { shareText } from "@/lib/page-meta";
import { SEASON_ONE, longDate, mondayCount } from "@/lib/seasons";
import { SUBRANKING_REMOVAL_RULES_EN } from "@/lib/subranking-removal-copy";

const DESCRIPTION =
  "How GSR runs the competition: surfers enter waves, judges place each wave in a list, and the places are published every Monday. Entry is free.";

export const metadata: Metadata = {
  title: "Rules",
  description: DESCRIPTION,
  alternates: languageAlternates("/rules"),
  ...shareText("Rules · GSR™", DESCRIPTION),
};

export default function RulesPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Protocol</p>
      <h1 className="mt-2 font-serif text-5xl">The rules execute themselves.</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink/80">
        GSR runs the competition in public. Surfers enter waves. Judges place each wave in a list. Every Monday at 12:00 UTC, the places are published. The ranking is season points and ranking status. Entry is free.
      </p>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Season One</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          {formatDate(SEASON_ONE.startsOn)} to {formatDate(SEASON_ONE.endsOn)}. Seventeen modalities, each with six
          divisions, men&apos;s and women&apos;s: Open, Masters 40+, Grandmasters 50+, Kahuna 60+, sub-18 and sub-15.{" "}
          Each modality is its own weekly contest and
          runs {mondayCount(SEASON_ONE.startsOn, SEASON_ONE.endsOn)} weekly championships. One wave per week in each
          modality. One wave enters one modality only, chosen by the surfer. Step-Off Tube, Big Wave Paddle-In and Big Wave Tow-In are open from age 18. Your ten best
          weekly points in that modality decide its season. Global Surfer of the Year is the weighted sum of every modality. Champions are named after {longDate(SEASON_ONE.endsOn)}.
        </p>
        <ol className="mt-4 list-decimal space-y-2 pl-5">
          {THEMES.map((theme) => (
            <li key={theme.slug}>
              {theme.name}
              {theme.oneLiner ? <span className="text-ink/60"> — {theme.oneLiner} Weight {theme.weight === 1.25 ? "×1.25" : theme.weight === 0.75 ? "×0.75" : "×1"}.</span> : null}
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Original waves</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          The camera&apos;s original file is required, cut only at the start and end of the ride, with no edits inside the wave. The wave must be filmed from its beginning to its end. A clip that shows only part of the wave cannot be approved. One wave per week in each
          modality, including the Pool modalities. The same file cannot be entered in two modalities. A file that matches an
          earlier entry is refused, including a copy that was saved again, trimmed, or cropped. Re-editing a wave that has already been entered — cropping, trimming, or altering it in any way — and submitting it again to get past the duplicate check is not allowed. If it is found, by the automated check or by manual review, the wave and its points are voided and the account is banned for one year. Each modality has a
          shape: a pool wave belongs in a Pool modality, an ocean wave does not, a frontside line
          belongs in Frontside Lines, a backside line belongs in Backside Lines, an aerial needs an aerial, a tube
          needs a tube, Big Wave Paddle-In is paddle-in only with no tow-in and is judged on size and commitment
          by surfers who are 18 or older, and Small Beach Break stays small. Anyone signed in can report a wave that is not from the current season. A judge can also report that a wave does not fit this modality. Uploads must be original,
          current-season footage. An old video of the same wave is evidence that the wave is not from the current season. A false declaration voids the wave and its points and leads to a one-year ban. If the file has no capture date, the wave still enters judging on that declaration. A file whose capture date falls outside the current season is refused automatically.
        </p>
        <p className="mt-3 leading-relaxed text-ink/80">{UPLOAD_RULES.waterOnly.en}</p>
        <p className="mt-3 leading-relaxed text-ink/80">{UPLOAD_RULES.bystanders.en}</p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Place, then points</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          A wave does not get a score. Each judge inserts one new wave into their own list. The verdict is published on Monday at 12:00 UTC.
          A placement can be changed until Sunday 23:59 UTC. After that, it is final.
          {JUDGING_RULE_EN}
        </p>
        <p className="mt-3 leading-relaxed text-ink/80">
          The system never shows you a wave of your own, or a wave from the exact modality-and-division combination you have entered this season — you may judge every other combination. It does not check family or sponsorship ties. Declare a child or ward, a spouse or close relative, or a sponsorship, employment or representation tie to privacy@gsr.surf with the subject &apos;Ties&apos;. You judge what is presented. If you know the surfer or have a conflict of interest, use I know this surfer / conflict of interest to skip that wave. The screen does not show the surfer.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">How to contest a result</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>The Monday verdict stands on the places the judges saved. You cannot appeal a place because you disagree with where a wave sits in a judge&apos;s list. That decision stands.</p>
          <p>What you can raise is an integrity issue: a wave from a previous season, a wave edited, sped up, generated or altered, or entered without the right to enter it, or more than one account for the same person.</p>
          <p>Anyone signed in can report a wave that is not from the current season, from the wave&apos;s page or from the judge&apos;s list. A report is not a finding. If a review is opened, we may suspend the account while it is reviewed. Suspension is preventive. You then have seven days to write a defense at /account/defense, also linked from your profile. A recorded decision follows, with a written reason. A penalty without a record is not valid.</p>
          <p>A published place is not re-judged. It is only reviewed if fraud in the wave itself is proven.</p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Points</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          Event points are 1000 / 571 / 393 / 321 / 250 / 179 / 125 / 89 / 64 / 43 / 37 / 32 / 27 / 23 / 20 / 17 / 15 / 13 / 11 / 9 / 8 / 7 for 1st through 22nd. From 23rd
          onward each wave scores 5. In a field of 400 waves, 11th scores 37, 22nd scores 7, and 23rd through 400th score 5. Weekly points are
          that modality&apos;s points for
          the week. Submissions close on Friday at 23:59 UTC. A wave submitted after that enters the following week. Judging closes on Sunday at 23:59 UTC. Your ten best weekly points in that modality decide its season. If two athletes have the same season points, the tiebreaker is more weekly wins, then the best single-week placement, then a shared tie with the same rank number. Standings update every Monday. Monday&apos;s verdict is
          computed inside the modality. Week 1 is January 1–8, and the first ranking publishes on January 11. Week 43 judging closes on October 31, and the final ranking publishes on November 1.
        </p>
      </section>

      <section className="mt-12" data-testid="rules-subranking-removal">
        <h2 className="font-serif text-3xl">Sub-rankings</h2>
        <p className="mt-3 leading-relaxed text-ink/80">{SUBRANKING_REMOVAL_RULES_EN}</p>
      </section>

      {/* GD-86 items 4 and 7 (Bruno 13/12 11:00 and 15:03): the Surfers and Judges pages moved here. */}
      <section id="surfers" className="mt-12 scroll-mt-8" data-testid="rules-surfers">
        <h2 className="font-serif text-3xl">
          Surfers
          </h2>
        <SurfersGuide />
        <SurferRights locale="en" />
      </section>

      <section id="judges" className="mt-12 scroll-mt-8" data-testid="rules-judges">
        <h2 className="font-serif text-3xl">
          Judges
          </h2>
        <JudgesGuide />
        <JudgeRights locale="en" />
      </section>

      <OfficialConstitution />
    </div>
  );
}
