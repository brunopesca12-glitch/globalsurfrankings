import type { Metadata } from "next";
import Link from "next/link";
import { GuidePage } from "@/components/Guide";
import { COLLEGE_QUORUM, UPPER_CHAMBER_SIZE } from "@/lib/constitution";
import { EYE_LEVEL_FLOORS } from "@/lib/eye";
import { SPONSOR_EMAIL } from "@/lib/public-site";
import { DEFAULT_VERDICT_QUORUM } from "@/lib/receipt";
import { SEASON_COUNTING_WEEKS } from "@/lib/season-rank";
import { longDate, PRESEASON, SEASON_ONE } from "@/lib/seasons";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Short answers for sponsors, surfers, and judges on Global Surf Rankings, with links to the Terms and the Privacy Policy.",
};

const GROUPS: { id: string; title: string; more: string; items: { q: string; a: string }[] }[] = [
  {
    id: "sponsors",
    title: "Sponsors",
    more: "/sponsors",
    items: [
      {
        q: "What is GSR?",
        a: "Global Surf Rankings is an asynchronous surf circuit. Surfers enter a wave. Judges place it. The site publishes the place every Monday. Season points and ranking status are what is live today.",
      },
      {
        q: "Who is the audience?",
        a: "Surfers who enter, judges who place waves, and anyone who reads the public rankings. We do not publish visitor counts, follower counts, or a demographic breakdown.",
      },
      {
        q: "When is Season One?",
        a: `Preseason is ${longDate(PRESEASON.startsOn)} through ${longDate(PRESEASON.endsOn)}. Those points do not count. Season One is ${longDate(SEASON_ONE.startsOn)} through ${longDate(SEASON_ONE.endsOn)}. The verdict is published every Monday at 12:00 São Paulo time.`,
      },
      {
        q: "What does a sponsor get?",
        a: "Season One has no sponsor. Prize money is to be announced. The site does not sell a package and does not list a price, a placement, or exclusivity. Nothing on the sponsors page is an offer.",
      },
      {
        q: "How do I get in touch?",
        a: `Email ${SPONSOR_EMAIL}. The sponsors page has a form that opens your email app. Privacy requests go to privacy@gsr.surf.`,
      },
    ],
  },
  {
    id: "surfers",
    title: "Surfers",
    more: "/surfers",
    items: [
      {
        q: "How do I enter?",
        a: "Sign up, then upload the original video file. A link is not an entry. Ocean entry is free. Pool entry is free.",
      },
      {
        q: "How many waves?",
        a: "One raw, unpublished wave from the current season, per week, per modality. You cannot bank a week you skip. The same file cannot be entered in two modalities.",
      },
      {
        q: "Which weeks count?",
        a: `Your best ${SEASON_COUNTING_WEEKS} weekly scores in that modality and division. Preseason points do not count toward Season One. A week from another modality is not added in.`,
      },
      {
        q: "How is my division chosen?",
        a: `Age on ${longDate(SEASON_ONE.ageAsOf)}. Under 40 is Open. 40 or older is Masters 40+. Each is men's and women's. There is no Junior division. You cannot change the date of birth.`,
      },
      {
        q: "I am 13 to 17, or under 13.",
        a: "Under 13 cannot create an account. Ages 13 to 17 need a parent or guardian's email, different from theirs. Until the guardian accepts, they can sign in and cannot enter a wave. After acceptance, the nickname can appear on a board. There is no public video and no public profile until they turn 18 and opt in.",
      },
      {
        q: "Can I use a pseudonym? Do you check identity?",
        a: "A pseudonym is allowed. The nickname is the name on the boards. We do not ask for a legal name or an identity document. There is no identity check and no KYC.",
      },
      {
        q: "What is Biggest Paddle-In Wave?",
        a: "It is paddle-in only, with no tow-in, judged on the biggest paddled wave. It is open from age 18. There is no second big-wave modality.",
      },
      {
        q: "When is the verdict, and can I appeal?",
        a: `Every Monday at 12:00 São Paulo time. A wave is ranked when ${DEFAULT_VERDICT_QUORUM} calibrated judges qualified for that modality have sealed a place. Short of ${DEFAULT_VERDICT_QUORUM}, it rolls to the next Monday. Once it is ranked, the verdict is final. There is no appeal.`,
      },
      {
        q: "What is a receipt?",
        a: "A ranked wave has a public receipt: the place, the quorum, a code for each judge, the eye level, the duel tallies, and hashes you can recompute. The code is not the judge's name. Check a weekly root on the verify page.",
      },
    ],
  },
  {
    id: "judges",
    title: "Judges",
    more: "/judges",
    items: [
      {
        q: "How do I become a judge?",
        a: `Sign up and open an athlete profile. That seats the Public. Enter a wave this season and you join the Athletes' College. The Upper Chamber is the top ${UPPER_CHAMBER_SIZE} of a category ranking. The Ranked and the Chamber of Champions are seated by the desk or by an invite. One person, one seat. Under 18 you are not seated in those three.`,
      },
      {
        q: "What is calibration?",
        a: "Every fourth card in the judge deck is a keyed pair. Two agreeing votes lock the key. Your hits feed the eye score. A judge counts toward the quorum after at least one calibration. The home page offers three comparisons with no account. That trial is not a seat.",
      },
      {
        q: "What are the Eye levels?",
        a: `The score runs from 0 to 100. ${EYE_LEVEL_FLOORS.map((level) => `${level.name} from ${level.min}`).join(", ")}. When both parts exist, closeness to Monday weighs 60% and calibration weighs 40%. The eye score does not mint season points.`,
      },
      {
        q: "What is the quorum?",
        a: `${DEFAULT_VERDICT_QUORUM} distinct calibrated judges, qualified for that modality. A judge counts once. Short of ${DEFAULT_VERDICT_QUORUM}, the wave is not ranked and rolls to the next Monday. A panel abstains below ${COLLEGE_QUORUM} sealed places.`,
      },
      {
        q: "Is a verdict final?",
        a: "Yes. There is no second judgment, no appeal, and no reopening. A suspension or a ban does not change a published place.",
      },
      {
        q: "Are judges anonymous?",
        a: "The receipt uses a code that changes with every wave. The ballot does not show the surfer. A name on your own panel is opt-in, and a surfer under 18 stays hidden.",
      },
      {
        q: "What conduct is expected?",
        a: "Place the wave you are shown. Do not judge your own division or a declared clubmate. Do not share an account. A report that a wave was already published is not proof. The surfer has a written defense. The ranking is not reopened.",
      },
      {
        q: "Who is a Presenter?",
        a: "Judges place the wave. They do not present the result. If a person introduces the Monday publication, the role is Presenter. A Presenter does not sit on a panel and does not change a verdict.",
      },
    ],
  },
];

export default function FaqPage() {
  return (
    <GuidePage
      eyebrow="Questions"
      title="FAQ"
      lede="Plain answers for a sponsor, a surfer, and a judge. The longer pages are linked under each group. Prize money is to be announced."
    >
      {GROUPS.map((group) => (
        <section key={group.id} id={group.id} className="mt-12">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-serif text-3xl">{group.title}</h2>
            <Link href={group.more} className="text-sm text-ocean hover:underline">
              Full page
            </Link>
          </div>
          <div className="mt-4 space-y-2">
            {group.items.map((item) => (
              <details key={item.q} className="border border-line bg-white px-4 py-3">
                <summary className="min-h-11 cursor-pointer py-2 font-medium">{item.q}</summary>
                <p className="pb-2 leading-relaxed text-ink/80">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      ))}

      <section id="legal" className="mt-12">
        <h2 className="font-serif text-3xl">Terms and privacy</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          The <Link href="/terms" className="text-ocean hover:underline">Terms of Use</Link> govern the account, the
          entry, and the judging. The{" "}
          <Link href="/privacy" className="text-ocean hover:underline">Privacy Policy</Link> says what we collect and
          how to ask for access, correction, or deletion. Both are drafts pending legal review. Privacy requests:
          privacy@gsr.surf.
        </p>
        <p className="mt-3 leading-relaxed text-ink/80">Prize money is to be announced on every one of these pages.</p>
      </section>
    </GuidePage>
  );
}
