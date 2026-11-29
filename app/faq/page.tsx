import type { Metadata } from "next";
import Link from "next/link";
import { GuidePage } from "@/components/Guide";
import { EYE_LEVEL_FLOORS } from "@/lib/eye";
import { PARTNER_EMAIL, sponsorFormEnabled } from "@/lib/public-site";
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
        a: "Global Surf Rankings is an asynchronous surf circuit. Surfers enter a wave. Judges compare waves. The site publishes the result every Monday. Season points and ranking status are what is live today.",
      },
      {
        q: "Who is the audience?",
        a: "Surfers who enter, judges who compare waves, and anyone who reads the public rankings. We do not publish visitor counts, follower counts, or a demographic breakdown.",
      },
      {
        q: "When is Season One?",
        a: `Preseason is ${longDate(PRESEASON.startsOn)} through ${longDate(PRESEASON.endsOn)}. Those points do not count. Season One is ${longDate(SEASON_ONE.startsOn)} through ${longDate(SEASON_ONE.endsOn)}. The verdict is published every Monday at 12:00 São Paulo time.`,
      },
      {
        q: "What does a sponsor get?",
        a: "Season One has no sponsor. This is an expression of interest only. The site does not sell a package and does not list a price, a placement, or exclusivity. Nothing on the sponsors page is an offer. No seat or slice is for sale.",
      },
      {
        q: "How do I get in touch?",
        a: sponsorFormEnabled()
          ? `The form on the sponsors page is an expression of interest. It is not a sale. The address is ${PARTNER_EMAIL}. Privacy requests go to privacy@gsr.surf.`
          : `This is an expression of interest only. The form is not open yet. Write to ${PARTNER_EMAIL}. We are not selling a sponsorship, a seat, or a slice, and we do not list a price. Privacy requests go to privacy@gsr.surf.`,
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
        q: "When is the verdict?",
        a: "Every Monday at 12:00 São Paulo time. A wave is ranked when the published quorum of judges who have completed a check comparison, and who are allowed to judge that modality, have recorded a place. Short of that quorum, it waits until the next Monday. The panel rules are published in the Regulation.",
      },
      {
        q: "What is a receipt?",
        a: "A ranked wave has a public receipt: the place, the quorum, a code for each judge, the eye level, how the comparisons came out, and hashes you can recompute. The code is not the judge's name. Check a weekly root on the verify page.",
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
        a: "Sign up. Comparing waves on the home page before you have an account is only a trial. How a seat is earned is on the judges page. The judging model that turns those seats into a Monday place follows the Rules. The panel rules are published in the Regulation.",
      },
      {
        q: "What is a check comparison?",
        a: "A check comparison is a pair of waves whose answer is already known. A judge answers one before counting toward a verdict. It does not change a surfer's place. The home page offers three comparisons with no account. That trial is not a place on a panel.",
      },
      {
        q: "What are the Eye levels?",
        a: `The score runs from 0 to 100. ${EYE_LEVEL_FLOORS.map((level) => `${level.name} from ${level.min}`).join(", ")}. When both parts exist, closeness to Monday weighs 60% and the check comparisons weigh 40%. The eye score does not change the season ranking.`,
      },
      {
        q: "What is the quorum?",
        a: "The published quorum of judges who have completed a check comparison and are allowed to judge that modality. A judge counts once. Short of that quorum, the wave is not ranked and waits until the next Monday. The panel rules are published in the Regulation.",
      },
      {
        q: "Who hosts Monday?",
        a: "Judges place the wave. They do not host the result. If a person introduces the Monday publication, that person is the Monday host. A host does not sit on a panel, does not place a wave, and does not change a verdict. No sponsorship seat has been sold.",
      },
      {
        q: "Are judges anonymous?",
        a: "The receipt uses a code that changes with every wave. The comparison does not show who rode the wave. A surfer under 18 is not named as a judge.",
      },
      {
        q: "What conduct is expected?",
        a: "Compare the waves you are shown. Do not use the card to find out who rode them. Do not share an account. A report that a wave was already published is not proof. The surfer can write a defense.",
      },
    ],
  },
];

export default function FaqPage() {
  return (
    <GuidePage
      eyebrow="Questions"
      title="FAQ"
      lede="Plain answers for a sponsor, a surfer, and a judge. The longer pages are linked under each group."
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
          how to ask for access, correction, or deletion. Privacy requests: privacy@gsr.surf.
        </p>
      </section>
    </GuidePage>
  );
}
