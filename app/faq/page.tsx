import type { Metadata } from "next";
import { ART16_EN } from "@/lib/art16";
import { JUDGING_RULE_EN } from "@/lib/desktop-ux";
import { languageAlternates } from "@/lib/alternates";
import Link from "next/link";
import type { ReactNode } from "react";
import { GuidePage } from "@/components/Guide";
import { SEASON_COUNTING_WEEKS } from "@/lib/season-rank";
import { shareText } from "@/lib/page-meta";
import { longDate, SEASON_ONE } from "@/lib/seasons";
import { SUBRANKING_REMOVAL_FAQ_EN_A, SUBRANKING_REMOVAL_FAQ_EN_Q } from "@/lib/subranking-removal-copy";

const DESCRIPTION = "Short answers for sponsors, surfers, and judges on Global Surf Rankings, with links to the Terms and the Privacy Policy.";

export const metadata: Metadata = {
  title: "FAQ",
  description: DESCRIPTION,
  alternates: languageAlternates("/faq"),
  ...shareText("FAQ · GSR™", DESCRIPTION),
};

const GROUPS: { id: string; title: string; more: string; items: { q: string; a: string }[] }[] = [
  {
    id: "sponsors",
    title: "Sponsors",
    more: "/sponsors",
    items: [
      {
        q: "What is GSR?",
        a: `Global Surf Rankings is an asynchronous surf circuit. Surfers enter a wave. Judges place each wave in a list. The site publishes the result every Monday. Season points open on ${longDate(SEASON_ONE.startsOn)}.`,
      },
      {
        q: "Who is the audience?",
        a: "Surfers who enter, judges who place each wave in a list, and anyone who reads the public rankings. We do not publish visitor counts, follower counts, or a demographic breakdown.",
      },
      {
        q: "When is Season One?",
        a: `Season One runs from ${longDate(SEASON_ONE.startsOn).replace(/ \d{4}$/, "")} to ${longDate(SEASON_ONE.endsOn)}. Week 1 is January 1–8, and the first ranking publishes on January 11. Week 43 judging closes on October 31, and the final ranking publishes on November 1. Points from before Season One do not count. The verdict is published every Monday at 12:00 UTC.`,
      },
      {
        q: "What does a sponsor get?",
        a: "Season One launches with no sponsor. The Sponsors page shows the three seats (Founding Presenter, Modality Presenter and Sub-ranking Sponsor), and the tenders page (/tenders) explains how they are sold. Neither page is an offer.",
      },
      {
        q: "How do I get in touch?",
        a: "Partnerships: partnerships@gsr.surf",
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
        a: "Submit your best wave each week, one per modality. Submissions close on Friday at 23:59 UTC. A wave submitted after that enters the following week. Judging closes on Sunday at 23:59 UTC. You cannot bank a week you skip. The same file cannot be entered in two modalities.",
      },
      {
        q: "Which weeks count?",
        a: `Your best ${SEASON_COUNTING_WEEKS} weekly points in that modality and division. Points from before Season One do not count. A week from another modality is not added in. If two athletes have the same season points, the tiebreaker is more weekly wins, then the best single-week placement, then a shared tie with the same rank number.`,
      },
      {
        q: "How is my division chosen?",
        a: `Your division follows your age on the date of the wave, and you choose among the divisions open to your age. You must be 13 or older on the day you submit the wave (18 or older for Step-Off Tube, Big Wave Paddle-In and Big Wave Tow-In).`,
      },
      {
        q: "I am 13 to 17, or under 13.",
        a: "Under 13 cannot create an account. Ages 13 to 17 need a parent or guardian's email, different from theirs. Until the guardian accepts, they can sign in and cannot enter a wave. After acceptance, the nickname can appear on a board. There is no public video and no public profile until they turn 18 and opt in. The guardian can revoke the acceptance or delete the account from the link in the email. Every wave they enter goes through the same automated technical validation as every other athlete. Judging is part of taking part. A 13–17 account that sends a wave must also judge: every 3 judgments you seal earn 1 entry, banked across the season, and a wave sent without a credit is held back from the weekly verdict. Judgments are drawn from other surfers' waves with no filter by age, so a 13–17 judge may see waves by adults and by other teens, including Big Wave Paddle-In. The guardian accepts this when accepting the Terms.",
      },
      {
        q: "Can I use a pseudonym? Do you check identity?",
        a: "A pseudonym is allowed. The nickname is the name on the boards. We do not ask for a legal name or an identity document. No identity check to enter. If a prize is paid, identity is verified only then, under Art. 31.",
      },
      {
        q: "What are the 18+ modalities?",
        a: "Big Wave Paddle-In is paddle-in only, with no tow-in, judged on size and commitment. Big Wave Tow-In is the biggest wave caught on a tow. Both are open from age 18, as is Step-Off Tube.",
      },
      {
        q: "When is the verdict?",
        a: "Every Monday at 12:00 UTC. A wave is ranked when the judges for that modality have inserted it into their own lists. A judge counts once. Short of that, it waits until the next Monday.",
      },
      {
        q: "Where can I watch a ranked wave?",
        a: "After Monday's ranking, the athlete profile lists that surfer's published waves with the modality, week, weekly place and field size, and points. Each annual ranking row has Watch wave for that surfer's best published wave in the modality and division, labelled with the week, #X of N, and points. The Leaderboard keeps the season table at the top; This week sits at the bottom, with one column per modality. A wave that is still waiting for Monday stays hidden. A surfer under 18 has no public video and no public profile.",
      },
      {
        q: "Can I contest a result?",
        a: "You cannot appeal a Monday place because you disagree with where a wave sits in a judge's list. That verdict stands. You can report an integrity issue. Anyone signed in can report a wave that is not from the current season, from the wave's page or from the judge's list. A report is not a finding. If a review is opened, we may suspend the account while it is reviewed. You then have seven days to write a defense at /account/defense, also linked from your profile. A recorded decision follows, with a written reason. A published place is not re-judged. It is only reviewed if fraud in the wave itself is proven. The longer explanation is in the Rules.",
      },
      {
        q: SUBRANKING_REMOVAL_FAQ_EN_Q,
        a: SUBRANKING_REMOVAL_FAQ_EN_A,
      },
      {
        q: "What is a receipt?",
        a: "A ranked wave has a public receipt: the place, the name of each judge once judging has closed, where the wave sat in each judge's list, and hashes you can recompute. During the week, ballots are sealed. When judging closes, each judge's final ballot is opened in the public log under that judge's name (/audit). Check a published hash on the verify page.",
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
        a: "Judging is part of entering. Every 3 judgments earn 1 entry, banked across the season: each wave you submit spends 1 credit and is held back from the weekly verdict while you have none. If there are no other waves to judge right now, your wave is released. To count toward Monday's verdict, finish those placements by Sunday 23:59 UTC. That is 3 judgments for 1 entry, banked across the season.",
      },
      {
        q: "What is a known-answer wave?",
        a: "A known-answer wave already has a place. The judge inserts it into their own list before counting toward a verdict. It does not change a surfer's place. The home page lets you try that list with no account. That trial is not a published place.",
      },
      {
        q: "Who hosts Monday?",
        a: "Each judge inserts one new wave into their own list. They do not host the result. If a person introduces the Monday publication, that person is the Monday host. A host does not insert waves into a list and does not change a verdict. The verdict is published on Monday at 12:00 UTC.",
      },
      {
        q: "Are judges anonymous?",
        a: `${ART16_EN} The list does not show who rode the wave. Accounts are for people aged 13 or older. Step-Off Tube, Big Wave Paddle-In and Big Wave Tow-In are open from age 18.`,
      },
      {
        q: "What conduct is expected?",
        a: `Insert each wave you are shown into your own list. ${JUDGING_RULE_EN} Do not use the list to find out who rode them. Do not share an account. A report that a wave is not from the current season is not proof. If a review is opened, the surfer has seven days to write a defense at /account/defense. A published ranking is not changed there.`,
      },
    ],
  },
];

function linkAnswer(text: string) {
  const parts: ReactNode[] = [];
  const pattern = /the Rules|\(\/audit\)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    if (match[0] === "the Rules") {
      parts.push(
        <Link key={key++} href="/rules" className="text-ocean hover:underline">
          the Rules
        </Link>,
      );
    } else {
      parts.push(
        <Link key={key++} href="/audit" className="text-ocean hover:underline">
          (/audit)
        </Link>,
      );
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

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
              <details open key={item.q} className="border border-line bg-white px-4 py-3">
                <summary className="min-h-11 cursor-pointer py-2 font-medium">{item.q}</summary>
                <p className="pb-2 leading-relaxed text-ink/80">{linkAnswer(item.a)}</p>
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
