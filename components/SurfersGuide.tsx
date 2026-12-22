import Link from "next/link";
import { GuideNav, GuideSection } from "@/components/Guide";
import { BIG_WAVE_NAME, BIG_WAVE_NOTE } from "@/lib/big-wave";
import { GUARDIAN_ACCEPT_TTL_MS } from "@/lib/guardian";
import { WAVES_PER_MODALITY_PER_ISO_WEEK } from "@/lib/constitution";
import { SEASON_COUNTING_WEEKS } from "@/lib/season-rank";
import { MAX_VIDEO_BYTES } from "@/lib/video-bytes";

/**
 * The former /surfers page text, moved into Rules as the Surfers section (GD-86 item 4, Bruno 13/12 11:00).
 * Nothing was cut: the lede and every section are the ones /surfers showed.
 */
export function SurfersGuide() {
  const maxMb = MAX_VIDEO_BYTES / (1024 * 1024);
  const acceptDays = GUARDIAN_ACCEPT_TTL_MS / (24 * 60 * 60 * 1000);
  return (
    <>
      <p className="mt-3 text-xs uppercase tracking-[0.22em] text-gold">How to enter</p>
      <p className="mt-4 text-lg leading-relaxed text-ink/80">
        Create an account, then submit your best wave each week, one per modality. Your best {SEASON_COUNTING_WEEKS} weeks
        count.
      </p>
      <GuideSection heading="h3" title="How to enter">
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

      <GuideSection heading="h3" title="The wave">
        <p>
          One raw wave. Submit your best wave each week, one per modality. Submissions close on Friday at 23:59 UTC. A wave submitted after that enters the following week. Judging closes on Sunday at 23:59 UTC. The cap is{" "}
          {WAVES_PER_MODALITY_PER_ISO_WEEK} wave per modality in that week.
        </p>
        <p>
          The camera&apos;s original file is required, cut only at the start and end of the ride, with no edits inside the wave. MP4, WebM, or MOV, up to {maxMb} MB. The same file cannot be
          entered twice, and it cannot be entered in a second modality, including a copy that was saved again, trimmed,
          or cropped.
        </p>
        <p>
          You are the surfer in the wave, and you confirm that you own the footage or have the right to submit it. The wave was ridden during the current season. An old video of the same wave is evidence that the wave is not from the current season. A false declaration voids the wave and its points and leads to a one-year ban. If the file has no capture date, the wave still enters judging on that declaration. A file whose capture date falls outside the current season is refused automatically.
        </p>
        <p>
          The clip has to fit the modality.
        </p>
        <p>Points from before Season One do not count toward Season One.</p>
      </GuideSection>

      <GuideSection heading="h3" title="What counts">
        <p>
          Weekly points are that modality&apos;s points for that week. Submissions close on Friday at 23:59 UTC. A wave submitted after that enters the following week. Judging closes on Sunday at 23:59 UTC. The season ranking is the sum of your best{" "}
          {SEASON_COUNTING_WEEKS} weekly points in that modality and division. A week from another modality is not
          added in. Points from before Season One are not added in.
        </p>
        <p>
          Standings update every Monday.
        </p>
      </GuideSection>

      <GuideSection heading="h3" title="Divisions">
        <p>
          Division age is your age on the date of the wave. Each modality has six divisions, men&apos;s and
          women&apos;s: Open, Masters 40+, 50+, 60+, sub-18 and sub-15. Open is for everyone. Masters 40+, 50+ and
          60+ are by minimum age, with no upper limit: you may enter any of them whose minimum age you have reached,
          and you choose. Sub-15 is for athletes aged 13 and 14, and sub-18 for athletes aged 13 to 17; Open remains
          open to them. Step-Off Tube, Big Wave Paddle-In and Big Wave Tow-In are open only to athletes 18 or older.
        </p>
        <p>You cannot change the date of birth. A mistake can be corrected. The date is not published.</p>
      </GuideSection>

      <GuideSection heading="h3" title="Age and a guardian">
        <p>Under 13: you cannot create an account. No account is stored.</p>
        <p>
          Ages 13 to 17: you give a parent or guardian&apos;s email. It has to be different from yours. We email that
          guardian a link to accept the terms for you, and a link to delete the account. The accept link expires in{" "}
          {acceptDays} days and works once. Until they accept, you can sign in and see a waiting page. You cannot enter a wave, you
          have no public profile, and you are not on a board.
        </p>
        <p>
          After they accept, and while you are under 18, your waves can be judged. The name on a board is the nickname,
          never a legal name. There is no public video and no public image by default, and no public profile. You
          cannot follow or be followed. On your 18th birthday the profile and videos stay private until you opt in
          yourself. The guardian can revoke the acceptance or delete the account from the link in the email.
        </p>
        <p>
          Judging is part of taking part. A 13–17 account that sends a wave must also judge: every 3 judgments you seal earn 1 entry, banked across the season, and a wave sent without a credit is held back from the weekly verdict. Judgments are drawn from other surfers&apos;
          waves with no filter by age, so a 13–17 judge may see waves by adults and by other teens, including Big
          Wave Paddle-In. The guardian accepts this when accepting the Terms.
        </p>
        <p>
          Every uploaded wave goes through an automated technical check of frames from the file, including waves
          entered by surfers under 18. A wave held for a person stays out of judging until that review is done.
        </p>
      </GuideSection>

      <GuideSection heading="h3" title={BIG_WAVE_NAME}>
        <p>
          {BIG_WAVE_NOTE} A younger account cannot choose it or enter a wave in it. There is no second big-wave
          modality.
        </p>
      </GuideSection>

      <GuideSection heading="h3" title="Name and identity">
        <p>
          The nickname is the name on the boards. A pseudonym is allowed. We do not ask for a legal name. We do not
          ask for an identity document to create an account or to enter a wave. No identity check to enter. If a prize is paid, identity is verified only then, under Art. 31.
        </p>
      </GuideSection>

      <GuideSection heading="h3" title="Verdicts">
        <p>
          The verdict is published every Monday at 12:00 UTC. Each judge inserts one new wave into their own list. Judging is part of entering. Every 3 judgments earn 1 entry, banked across the season: each wave you submit spends 1 credit and is held back from the weekly verdict while you have none. If there are no other waves to judge right now, your wave is released. To count toward Monday&apos;s verdict, finish those placements by Sunday 23:59 UTC.
        </p>
        <p>
          The drop itself is on <Link href="/verdict" className="text-ocean hover:underline">the verdict page</Link>.
        </p>
      </GuideSection>

      <GuideSection heading="h3" title="Receipts">
        <p>
          A ranked wave has a public receipt. It shows the place, the name of each judge once judging has closed, where the wave sat in each judge&apos;s list, and hashes anyone can recompute. During the week, ballots are sealed. When judging closes, each judge&apos;s final ballot is opened in the public log under that judge&apos;s name (
          <Link href="/audit" className="text-ocean hover:underline">/audit</Link>
          ). Check a published hash on the{" "}
          <Link href="/verify" className="text-ocean hover:underline">verify page</Link>.
        </p>
        <p>The surfer&apos;s name stays off the receipt until the wave is ranked. A minor&apos;s video is not public.</p>
      </GuideSection>

      <GuideNav />
    </>
  );
}
