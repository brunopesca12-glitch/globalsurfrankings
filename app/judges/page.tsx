import type { Metadata } from "next";
import Link from "next/link";
import { GuidePage, GuideSection } from "@/components/Guide";
import { EYE_LEVEL_FLOORS } from "@/lib/eye";
import { defenseWindowDays } from "@/lib/retention";
import { COLLEGE_SEAT_LABEL } from "@/lib/tribunal";

export const metadata: Metadata = {
  title: "Judges",
  description: "How judging works on Global Surf Rankings: comparative duels and anonymous judges. The Regulation will be published before the season opens.",
};

export default function JudgesPage() {
  const defenseDays = defenseWindowDays();

  return (
    <GuidePage
      eyebrow="Compare the waves"
      title="Judges"
      lede="A judge watches two waves and says which one goes higher. The surfer is not shown. The Regulation will be published before the season opens."
    >
      <GuideSection title="How a seat is earned">
        <p>How a seat is earned is described here. The judging model that turns those seats into a Monday place follows the Rules.</p>
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            {COLLEGE_SEAT_LABEL.CHAMBER}. By invitation, for a former professional-tour title holder after they have
            left that tour. GSR is not affiliated with that tour.
          </li>
          <li>
            {COLLEGE_SEAT_LABEL.RANKED}. A current professional-circuit ranking, confirmed by the desk. GSR is not
            affiliated with that circuit.
          </li>
          <li>
            {COLLEGE_SEAT_LABEL.UPPER}. Earned on the board, from the top of a modality ranking. It is not assigned.
          </li>
          <li>
            {COLLEGE_SEAT_LABEL.ATHLETES}. Enter a wave this season and you join. You judge divisions other than your
            own.
          </li>
          <li>{COLLEGE_SEAT_LABEL.PUBLIC}. A verified athlete profile opens it.</li>
        </ol>
        <p>
          One person holds one seat. Under 18, after a guardian has accepted, you can be asked to judge. You are not
          seated in the Chamber of Champions, the Ranked, or the Upper Chamber, and you are not named as a judge. With
          no account, the home page asks you to compare three pairs. That is a trial. It does not put you on a panel.
          A seat starts at <Link href="/sign-up" className="text-ocean hover:underline">sign up</Link>.
        </p>
      </GuideSection>

      <GuideSection title="What you do">
        <p>
          Each card shows two waves and asks which one goes higher. You order the waves you are shown. You do not see
          who rode them. You do not judge your own division, or a wave from a club you have declared. Declare a
          conflict, including family, a coach, a sponsor, or any other tie, and skip that comparison. How judge data
          is shown or hidden is in the{" "}
          <Link href="/privacy" className="text-ocean hover:underline">Privacy Policy</Link>.
        </p>
        <p>
          Before a judge counts toward a verdict, they answer a check comparison: a pair of waves whose answer is
          already known. It tests whether the judge sees the same difference. It does not change a surfer&apos;s place.
        </p>
        <p>
          To be judged, you judge. Your entry joins Monday when this week&apos;s queue is complete. The Regulation
          will be published before the season opens. The rules that are already public are on the{" "}
          <Link href="/rules" className="text-ocean hover:underline">rules</Link> page.
        </p>
      </GuideSection>

      <GuideSection title="Eye score">
        <p>
          The eye score runs from 0 to 100. It mixes how close your places sit to Monday&apos;s published order with
          how many check comparisons you matched. When both exist, closeness to Monday weighs 60% and the check
          comparisons weigh 40%. The eye score does not change the season ranking.
        </p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {EYE_LEVEL_FLOORS.map((level) => (
            <li key={level.name} className="border border-line bg-white px-3 py-3">
              <p className="font-medium">{level.name}</p>
              <p className="text-sm text-ink/70">{level.min} and above</p>
            </li>
          ))}
        </ul>
        <p>After you sign in, the eye page shows your score and your level.</p>
      </GuideSection>

      <GuideSection title="The verdict">
        <p>
          A wave is ranked only when the published quorum of judges who have completed a check comparison, and who are
          allowed to judge that modality, have recorded a place. A judge counts once. Short of that quorum, the wave
          is not ranked and waits until the next Monday. The verdict is published every Monday at 12:00 São Paulo time.
          The Regulation will be published before the season opens.
        </p>
      </GuideSection>

      <GuideSection title="Anonymity">
        <p>
          Judges are not named on the receipt. Each judged wave shows a code for each judge, the eye level at the time
          of the vote, and how the comparisons came out. The code changes with every wave. A single vote is not a
          public name.
        </p>
        <p>The comparison you are judging never shows who rode the wave. A surfer under 18 is not named as a judge.</p>
      </GuideSection>

      <GuideSection title="Monday host">
        <p>
          Judges place the wave. They do not host the result. If a person introduces the Monday publication, that
          person is the Monday host. A host does not sit on a panel, does not place a wave, and does not change a
          verdict. No sponsorship seat has been sold.
        </p>
      </GuideSection>

      <GuideSection title="Conduct">
        <p>
          Compare the waves you are shown. Do not use the card to find out who rode them. Do not share an account.
        </p>
        <p>
          A signed-in judge can report a wave that was already published. A report is not proof. The account may be
          paused while the report is read. The surfer has a written defense, {defenseDays} days. A request for
          reconsideration may follow, as described in the Terms.
        </p>
      </GuideSection>
    </GuidePage>
  );
}
