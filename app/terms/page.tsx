import type { Metadata } from "next";
import { languageAlternates } from "@/lib/alternates";
import { readMinimumAge } from "@/lib/min-age";
import { TERMS_VERSION } from "@/lib/legal";

export const metadata: Metadata = { title: "Terms of Use", alternates: languageAlternates("/terms") };

export default function TermsPage() {
  const adultsOnly = readMinimumAge() === 18;
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <p>Draft — under legal review; final version before launch</p>
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Global Surf Rankings</p>
      <h1 className="mt-2 font-serif text-5xl">Terms of Use</h1>
      <p className="mt-4 text-sm text-ink/60">Version {TERMS_VERSION}. These terms govern gsr.surf and globalsurfrankings.com.</p>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">The service</h2>
        <p>
          Global Surf Rankings (&ldquo;GSR&rdquo;) is an asynchronous surf circuit. You enter a wave, peers place it,
          and Monday publishes an ordinal place. Season points and ranking status are published.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Accounts</h2>
        <p>
          One person, one account. You give a nickname, email, password, and date of birth. The nickname is the name
          on the boards. A pseudonym is allowed for everyone. We do not ask for a legal name. We do not ask for an
          identity document to create an account or to enter a wave. You are responsible for keeping the password
          confidential. From age 18 you may also save a country, city, club, short note, and hashtags.
        </p>
        <p>
          {adultsOnly ? null : "You must be 13 or older. If you are under 13, you cannot create an account. "}
          We store the date of birth to check your age and to set your division (Open, or Masters 40+ from age 40,
          men&apos;s and women&apos;s, on the last day of the season). You cannot change that date. A mistake can
          be corrected. We do not publish the date.
        </p>
        <p>
          Biggest Paddle-In Wave is paddle-in only, with no tow-in, and is judged on the biggest paddled wave. It is
          open from age 18. A younger account cannot choose it or enter a wave in it.
        </p>
        {adultsOnly ? null : (
          <>
            <p>
              If you are 13 to 17, you give a parent or guardian&apos;s email. It has to be different from
              yours. We email that guardian one link to accept these terms for you, and one link to delete the account.
              The accept link expires in 7 days and works once. Until they accept, you can sign in and see a waiting page.
              You cannot enter a wave, you have no public profile, and you are not on a board. We do not keep edition,
              country, or city until they accept. The box you tick at signup is an acknowledgement that the guardian
              will accept these terms. It is not your acceptance. We store the time of that acknowledgement. We do not
              store a terms acceptance or a terms version on your account at signup.
            </p>
            <p>
              After they accept, and while you are under 18, your waves can be judged and your nickname can appear on a
              board. There is no public video and no public profile. Those pages ask search engines not to index them.
              You cannot follow or be followed, and your judging name stays hidden. On your 18th
              birthday the age limits can end only after you opt in yourself. Nothing from the minor years is published
              on its own. The guardian&apos;s deletion link uses the same
              deletion as any other account. The guardian accepts these terms. That acceptance is stored on the
              guardian&apos;s consent record — the time, the network address, the browser, the guardian&apos;s email,
              the guardian&apos;s name, the relationship, and the terms version — even if the account is later deleted.
              We do not copy that acceptance onto your account.
            </p>
            <p>
              Judging is part of taking part. A 13–17 account that sends a wave must also judge: place at least 3 waves of other athletes in the same week, or the wave is held back from the weekly verdict. Judgments are drawn from other
              surfers&apos; waves with no filter by age, so a 13–17 judge may see waves by adults and by other teens,
              including Biggest Paddle-In Wave. The guardian accepts this when accepting the Terms.
            </p>
          </>
        )}
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Entries</h2>
        <p>
          Entry is free. One wave per week in each modality. Pool Ride is a modality and uses the same cap. There is
          no banking of unused weeks.
        </p>
        <p>
          Every upload must be your original footage. Submit your best wave each week, one per modality. It must never have
          been posted on any social network or other platform. You confirm that when you enter. The same wave cannot
          be entered twice, and it cannot be entered in a second modality, including a copy that was saved again,
          trimmed, or cropped. The clip has to fit the modality you chose.
        </p>
        {/* Constitution Art. 38 (legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md:283): the list and the penalty below are its literal words. */}
        <p>
          Reposting an old wave, or a wave that was already published anywhere, is a breach of these terms. A false
          declaration — a wave from a previous season, previously published footage, a wave edited, sped up, generated
          or altered by any means, or submitted without right: the wave and its points are voided and the athlete is
          banned from the platform for one year. Verification uses metadata, automated analysis and community
          reporting. GSR may refuse the entry and remove it. A signed-in surfer or judge may report a wave that was
          already published. We review that report.
        </p>
        <p>
          When you upload, you confirm: You are the surfer in the wave, and you confirm that you own the footage or have the right to submit it. Authorship stays with the surfer. If you are 18 or older,
          those ticks grant GSR a non-exclusive license to display, rank, and promote the wave, and we store the time
          and the version of that license on the entry. Your acceptance of these terms is recorded at signup and again
          at each entry, on your account and on the entry. If you are 13 to 17, you do not accept these terms and you
          do not grant that license. Your guardian accepted the terms and granted a license limited to judging and
          ranking, with no public display or promotion. The boxes you tick at entry only declare the facts. We store
          the time of those acknowledgements on the entry. The license fields stay empty. We do not store a terms
          acceptance or a terms version on your account.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Judging</h2>
        <p>
          Judging is part of entering. Each wave you submit is held back from the weekly verdict until you have placed at least 3 waves of other athletes in that week. If there are no other waves to judge right now, your wave is released. To count toward Monday&apos;s verdict, finish those placements by Sunday 23:59 UTC−03. You
          insert each new wave into your own list. The system never shows you a wave of your own, or a wave from the exact modality-and-division combination you have entered this season — you may judge every other combination. It does not check family or sponsorship ties. Declare a child or ward, a spouse or close relative, or a sponsorship, employment or representation tie to privacy@gsr.surf with the subject &apos;Ties&apos;. You judge what is presented and do not recuse. The screen does not show
          the surfer. A wave is ranked when the judges for that modality have inserted it into their own lists. Short of that, the wave is
          not ranked and waits until the next Monday. GSR records that the judges judged and that the votes stay sealed and can be checked. Judges
          are not named. A placement can be changed until Sunday 23:59 UTC−03. After that, it is final. Each judged wave has a public receipt: a stable pseudonym, the eye score at the time of the
          vote, where the wave sat in each judge&apos;s list, and the hashes anyone can recompute. The eye score is the judge&apos;s score, not a score given to a wave.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Points</h2>
        <p>
          Season points are calculated from published places and can change until the season closes, because the
          field size changes.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Acceptable use</h2>
        <p>
          Do not impersonate another surfer, share an account, attack the site, scrape it in a way that degrades it,
          upload malware, or enter footage you do not have the right to use. Do not include anyone else&apos;s private
          information in a video or a profile note.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Suspension</h2>
        <p>
          A report that a wave was seen before is a report, not proof. We may suspend the account while it is
          reviewed. Suspension is preventive. We email notice and you have a written defense of seven days. A
          one-year ban is a later recorded decision with a written reason.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Disclaimers</h2>
        <p>
          The site is provided as available. Rankings, points, and video playback can be interrupted. We do not
          warrant that a place or a points total is free of error, or that a video will play on every device. Surfing
          is dangerous. Entering a wave on GSR does not make GSR responsible for how or where it was ridden.
        </p>
        <p>
          To the extent the law allows, GSR is not liable for lost points, lost ranking, lost footage, or indirect
          damages arising from use of the site. Nothing in these terms limits liability that cannot legally be
          limited.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Changes and law</h2>
        <p>
          We may update these terms. If the change needs a new acceptance, the version number changes and the signup
          and entry forms ask again. Continued use after a posted update is acceptance of the parts that do not
          require a new tick. These terms are governed by the laws of Brazil. The courts of São Paulo have
          jurisdiction, without taking away any right a consumer has to sue at home.
        </p>
        <p>Questions: privacy@gsr.surf.</p>
      </section>
    </div>
  );
}
