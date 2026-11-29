import type { Metadata } from "next";
import Link from "next/link";
import { GuidePage, GuideSection } from "@/components/Guide";
import { BIG_WAVE_NAME, BIG_WAVE_NOTE } from "@/lib/big-wave";
import { GUARDIAN_ACCEPT_TTL_MS } from "@/lib/guardian";
import { THEMES } from "@/lib/catalogue";
import { WAVES_PER_MODALITY_PER_ISO_WEEK } from "@/lib/constitution";
import { DEFAULT_VERDICT_QUORUM } from "@/lib/receipt";
import { SEASON_COUNTING_WEEKS } from "@/lib/season-rank";
import { longDate, PRESEASON, SEASON_ONE } from "@/lib/seasons";
import { MAX_VIDEO_BYTES } from "@/lib/video-bytes";

export const metadata: Metadata = {
  title: "Surfers",
  description: "How to enter Global Surf Rankings: one raw unpublished wave per week per modality, divisions, guardians, verdicts, and receipts.",
};

export default function SurfersPage() {
  const maxMb = MAX_VIDEO_BYTES / (1024 * 1024);
  const acceptDays = GUARDIAN_ACCEPT_TTL_MS / (24 * 60 * 60 * 1000);
  const otherModalities = THEMES.filter((theme) => theme.slug !== "biggest-paddle-in");

  return (
    <GuidePage
      eyebrow="How to enter"
      title="Surfers"
      lede={`Create an account, then enter one raw unpublished wave from the current season, per week, per modality. Your best ${SEASON_COUNTING_WEEKS} weeks count. Prize money is to be announced.`}
    >
      <GuideSection title="How to enter">
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            <Link href="/sign-up" className="text-ocean hover:underline">Sign up</Link>. One person, one account. You
            give a nickname, email, password, and date of birth.
          </li>
          <li>
            From age 18 you also choose men&apos;s or women&apos;s and a country. Ages 13 to 17 give a parent or
            guardian&apos;s email first. See the age rules below.
          </li>
          <li>
            Sign in and open Enter a wave. Upload the original video file. A link is not an entry.
          </li>
        </ol>
        <p>Ocean entry is free. Pool entry is free. You cannot bank a week you skip.</p>
      </GuideSection>

      <GuideSection title="The wave">
        <p>
          One raw, unpublished wave from the current season, per week, per modality. The cap is{" "}
          {WAVES_PER_MODALITY_PER_ISO_WEEK} wave per modality in an ISO week. The week is UTC. São Paulo time does not
          move the week boundary.
        </p>
        <p>
          Upload the original file from the camera. MP4, WebM, or MOV, up to {maxMb} MB. The same file cannot be
          entered twice, and it cannot be entered in a second modality, including a copy that was saved again, trimmed,
          or cropped.
        </p>
        <p>
          You confirm three things: you are the surfer in the wave, you filmed it or you have the filmer&apos;s
          permission, and the wave has never been posted on any social network or other platform. Reposting an old
          wave, or a wave that was already published, can close the account.
        </p>
        <p>
          The clip has to fit the modality. The site checks frames from the file. A clear miss is refused. An unsure
          read is accepted and marked for review. A file whose capture date falls outside the season is refused. A
          file with no capture date is accepted and marked for review.
        </p>
        <p>
          Preseason footage is {longDate(PRESEASON.startsOn)} through {longDate(PRESEASON.endsOn)}. Those points do not
          count toward Season One. Season One footage is {longDate(SEASON_ONE.startsOn)} through{" "}
          {longDate(SEASON_ONE.endsOn)}. Before preseason opens, a file filmed from 1 November 2026 can be entered for
          preseason.
        </p>
      </GuideSection>

      <GuideSection title="What counts">
        <p>
          A weekly score is that modality&apos;s points for that ISO week. The season ranking is the sum of your best{" "}
          {SEASON_COUNTING_WEEKS} weekly scores in that modality and division. A week from another modality is not
          added in. Preseason points are not added in.
        </p>
        <p>
          The points curve is on the <Link href="/rules" className="text-ocean hover:underline">rules</Link>. Points can
          move until the season closes, because the field size moves. A published place is not corrected.
        </p>
      </GuideSection>

      <GuideSection title="Divisions">
        <p>
          Division age is your age on {longDate(SEASON_ONE.ageAsOf)}. Under 40 on that day is Open. 40 or older is
          Masters 40+. Each of those is men&apos;s and women&apos;s. There is no Junior division in Season One.
        </p>
        <p>You cannot change the date of birth. The desk can correct a mistake. The date is not published.</p>
      </GuideSection>

      <GuideSection title="Age and a guardian">
        <p>Under 13: you cannot create an account. No account is stored.</p>
        <p>
          Ages 13 to 17: you give a parent or guardian&apos;s email. It has to be different from yours. We email that
          guardian a link to accept the terms for you, and a link to delete the account. The accept link expires in{" "}
          {acceptDays} days and works once. Until they accept, you can sign in and see a waiting page. You cannot enter a wave, you
          have no public profile, and you are not on a board.
        </p>
        <p>
          After they accept, and while you are under 18, your waves can be judged and your nickname can appear on a
          board. There is no public video and no public profile. You cannot follow or be followed. On your 18th
          birthday the profile and videos stay private until you opt in yourself. The guardian can revoke the
          acceptance or delete the account from the link in the email.
        </p>
        <p>
          Surfers under 18 enter {otherModalities.length} of the {THEMES.length} modalities. {BIG_WAVE_NAME} stays
          closed. The full account rules are in the{" "}
          <Link href="/terms" className="text-ocean hover:underline">Terms</Link> and the{" "}
          <Link href="/privacy" className="text-ocean hover:underline">Privacy Policy</Link>.
        </p>
      </GuideSection>

      <GuideSection title={BIG_WAVE_NAME}>
        <p>
          {BIG_WAVE_NOTE} A younger account cannot choose it or enter a wave in it. There is no second big-wave
          modality.
        </p>
      </GuideSection>

      <GuideSection title="Name and identity">
        <p>
          The nickname is the name on the boards. A pseudonym is allowed. We do not ask for a legal name. We do not
          ask for an identity document to create an account or to enter a wave. There is no identity check and no KYC.
        </p>
      </GuideSection>

      <GuideSection title="Verdicts">
        <p>
          The verdict is published every Monday at 12:00 São Paulo time. A wave is ranked only when {DEFAULT_VERDICT_QUORUM}{" "}
          distinct calibrated judges, qualified for that modality, have sealed a place. Short of {DEFAULT_VERDICT_QUORUM},
          the wave is not ranked and rolls to the next Monday.
        </p>
        <p>
          Once those judges have placed it, the verdict is final. There is no second judgment, no appeal, and no
          reopening. GSR records that the judges judged. GSR does not replace the place. Your own entry joins that
          Monday only when your ballot queue for the week is complete. You do not place your own division.
        </p>
        <p>
          The drop itself is on <Link href="/verdict" className="text-ocean hover:underline">the verdict page</Link>.
        </p>
      </GuideSection>

      <GuideSection title="Receipts">
        <p>
          A ranked wave has a public receipt. It shows the place, the quorum, a code for each judge, the eye level at
          the time of the vote, the duel tallies, and hashes anyone can recompute. The code changes with every wave.
          It is not the judge&apos;s name. You can check a weekly root at{" "}
          <Link href="/verify" className="text-ocean hover:underline">verify</Link>.
        </p>
        <p>The surfer&apos;s name stays off the receipt until the wave is ranked. A minor&apos;s video is not public.</p>
      </GuideSection>

      <GuideSection title="Prize money">
        <p>
          Prize money is to be announced. The column stays on the profile and stays blank. Entry does not create a
          balance, and a place does not create one.
        </p>
      </GuideSection>
    </GuidePage>
  );
}
