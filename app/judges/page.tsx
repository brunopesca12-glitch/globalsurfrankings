import type { Metadata } from "next";
import Link from "next/link";
import { GuidePage, GuideSection } from "@/components/Guide";
import { COLLEGE_QUORUM, UPPER_CHAMBER_SIZE, WEEKLY_JUDGING_BALLOTS } from "@/lib/constitution";
import { EYE_LEVEL_FLOORS } from "@/lib/eye";
import { DEFAULT_CALIBRATION_MINIMUM, DEFAULT_VERDICT_QUORUM } from "@/lib/receipt";
import { defenseWindowDays } from "@/lib/retention";
import { COLLEGE_SEAT_LABEL } from "@/lib/tribunal";

export const metadata: Metadata = {
  title: "Judges",
  description: "How to judge on Global Surf Rankings: seats, calibration, Eye score, the 7-judge quorum, anonymity, and conduct.",
};

export default function JudgesPage() {
  const defenseDays = defenseWindowDays();

  return (
    <GuidePage
      eyebrow="Place the wave"
      title="Judges"
      lede="A judge gives a wave a place, not a score. The screen does not show the surfer. Monday publishes the median. The verdict is final."
    >
      <GuideSection title="How to become one">
        <p>One person sits in one seat. A desk override wins. Otherwise the order is the list below.</p>
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            {COLLEGE_SEAT_LABEL.CHAMBER}. By invitation, for a former world champion after they leave the elite tour.
            The desk seats them, or a personal invite link does. The panel name on screen is Champions.
          </li>
          <li>
            {COLLEGE_SEAT_LABEL.RANKED}. A current professional-circuit ranking, confirmed by the desk. It is not a
            box you tick yourself. The panel name is Pro tour.
          </li>
          <li>
            {COLLEGE_SEAT_LABEL.UPPER}. The top {UPPER_CHAMBER_SIZE} of a category ranking. It is earned on the board. The panel name
            is Top 10.
          </li>
          <li>
            {COLLEGE_SEAT_LABEL.ATHLETES}. Enter a wave this season and you join automatically. You judge every
            division except your own. The panel name is Athletes.
          </li>
          <li>
            {COLLEGE_SEAT_LABEL.PUBLIC}. A verified athlete profile opens it. The panel name is Everyone.
          </li>
        </ol>
        <p>
          The desk does not judge unless it is invited. An account with no athlete profile does not judge unless it
          is invited. Under 18, after a guardian has accepted, you can sit with Athletes or the Public. You are not
          seated in the Chamber, the Ranked, or the Upper Chamber, and your judging name stays hidden.
        </p>
        <p>
          With no account, the home page asks you to compare three pairs and shows an eye score. That is a trial. A
          seat starts at <Link href="/sign-up" className="text-ocean hover:underline">sign up</Link>.
        </p>
      </GuideSection>

      <GuideSection title="What you do">
        <p>
          You drop each wave into your own list, best at the top. The question on the card is which wave goes higher.
          The weekly queue is {WEEKLY_JUDGING_BALLOTS} ballots. You never place your own division, or a declared
          clubmate&apos;s. The screen does not show the surfer.
        </p>
        <p>
          A panel&apos;s place is the middle of its sealed ballots. Below {COLLEGE_QUORUM}, that panel abstains. The
          wave&apos;s place is the middle of the panels that reached {COLLEGE_QUORUM}. An even split resolves toward
          the Chamber of Champions.
        </p>
        <p>
          To be judged, you judge. Your entry joins Monday when this week&apos;s ballot queue is complete. The rules
          for the points that follow a place are on the{" "}
          <Link href="/rules" className="text-ocean hover:underline">rules</Link>. The eye score does not mint season
          points.
        </p>
      </GuideSection>

      <GuideSection title="Calibration">
        <p>
          One card in every four of the judge deck is a calibration pair. The desk and
          judges marked to set the key vote on those pairs. Two agreeing votes lock the key. Three or more lock when
          one side has a strict majority. A split stays open until another vote breaks it.
        </p>
        <p>
          A judge counts toward Monday&apos;s quorum after at least {DEFAULT_CALIBRATION_MINIMUM} calibration. The eye
          score uses your calibration hits. It does not change the place you gave a wave.
        </p>
      </GuideSection>

      <GuideSection title="Eye score">
        <p>
          The eye score runs from 0 to 100. It mixes how close your places sit to Monday with the share of calibration
          pairs you matched. When both exist, closeness to Monday weighs 60% and calibration weighs 40%. Season points
          still come only from the Monday verdict.
        </p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {EYE_LEVEL_FLOORS.map((level) => (
            <li key={level.name} className="border border-line bg-white px-3 py-3">
              <p className="font-medium">{level.name}</p>
              <p className="text-sm text-ink/70">{level.min} and above</p>
            </li>
          ))}
        </ul>
        <p>After you sign in, the eye page shows your score, your level, and your streaks.</p>
      </GuideSection>

      <GuideSection title="Quorum">
        <p>
          A wave is ranked only when {DEFAULT_VERDICT_QUORUM} distinct calibrated judges, qualified for that modality,
          have sealed a place. A judge counts once. Short of {DEFAULT_VERDICT_QUORUM}, the wave is not ranked and rolls
          to the next Monday.
        </p>
        <p>The verdict is published every Monday at 12:00 São Paulo time.</p>
      </GuideSection>

      <GuideSection title="Final, with no appeal">
        <p>
          Once the quorum is in, that panel&apos;s verdict is final. There is no second judgment, no appeal, and no
          reopening of the queue. GSR checks that the qualified judges judged and that the votes stay sealed. GSR does
          not judge the merit and does not replace the place.
        </p>
        <p>
          A suspension or a ban does not reopen a published place. The ranking stays the judges&apos; place.
        </p>
      </GuideSection>

      <GuideSection title="Anonymity">
        <p>
          Judges are not named on the receipt. Each judged wave shows a code for each judge, the eye level at the time
          of the vote, and the duel tallies. The code changes with every wave. A single vote is not a public identity.
        </p>
        <p>
          On your own panel, names are opt-in. Lower deviation is closer to Monday. A surfer under 18 stays hidden.
          The ballot you are judging never shows who rode the wave.
        </p>
      </GuideSection>

      <GuideSection title="Presenter">
        <p>
          Judges place the wave. They do not present the result. The site publishes the verdict at 12:00 São Paulo
          time on Monday. If a person introduces that publication, the role is Presenter. A Presenter does not sit on
          a panel, does not place a wave, and does not change a verdict.
        </p>
      </GuideSection>

      <GuideSection title="Conduct">
        <p>
          Place the wave you are shown. Do not use the ballot to find out who rode it. Do not share an account. Do not
          judge your own division or a declared clubmate.
        </p>
        <p>
          A signed-in judge can report a wave that was already published, or mark that they have seen it before. A
          report is not proof. The desk may suspend the account while it is reviewed. Suspension is preventive. The
          surfer gets notice and a written defense, {defenseDays} days. A permanent ban is a later recorded decision
          with a written reason. That decision is not final in the way a ranking is final.
        </p>
        <p>Judge fees are to be announced. Nothing is paid for a ballot in Season One.</p>
      </GuideSection>
    </GuidePage>
  );
}
