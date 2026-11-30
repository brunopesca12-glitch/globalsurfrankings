import type { Metadata } from "next";
import { readMinimumAge } from "@/lib/min-age";
import { LegalDraft } from "@/components/LegalDraft";
import { TERMS_VERSION } from "@/lib/legal";

export const metadata: Metadata = { title: "Terms of Use" };

export default function TermsPage() {
  const adultsOnly = readMinimumAge() === 18;
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <LegalDraft />
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Global Surf Rankings</p>
      <h1 className="mt-2 font-serif text-5xl">Terms of Use</h1>
      <p className="mt-4 text-sm text-ink/60">Version {TERMS_VERSION}. These terms govern gsr.surf and globalsurfrankings.com.</p>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">The service</h2>
        <p>
          Global Surf Rankings (&ldquo;GSR&rdquo;) is an asynchronous surf circuit. You enter a wave, peers place it,
          and Monday publishes an ordinal place. Season points and ranking status are the prize. Season prize money
          and career earnings are shown on every athlete. While no sponsor is affixed those amounts are blank. GSR
          does not offer a cash prize, hold an escrow, or pay a wallet.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Accounts</h2>
        <p>
          One person, one account. You give a nickname, email, password, and date of birth. The nickname is the name
          on the boards. A pseudonym is allowed for everyone. We do not ask for a legal name. We do not ask for an
          identity document to create an account or to enter a wave. You are responsible for keeping the password
          confidential. From age 18 you may also save a country, city, club, short note, hashtags, and a public
          stablecoin address. Never send a seed phrase or a private key. We will not ask for one.
        </p>
        <p>
          {adultsOnly
            ? "You must be 18 or older. If you are under 18, you cannot create an account."
            : "You must be 13 or older. If you are under 13, you cannot create an account."}{" "}
          We store the date of birth to check your age and to set your division (Open, or Masters 40+ from age 40,
          men&apos;s and women&apos;s, on the last day of the season). You cannot change that date. The desk can
          correct a mistake. We do not publish the date.
        </p>
        <p>
          Biggest Paddle-In Wave is paddle-in only, with no tow-in, and is judged on the biggest paddled wave. It is
          open from age 18. A younger account cannot choose it or enter a wave in it.
        </p>
        {adultsOnly ? null : (
          <>
            <p>
              If you are 13 to 15, or 16 or 17, you give a parent or guardian&apos;s email. It has to be different from
              yours. We email that guardian one link to accept these terms for you, and one link to delete the account.
              The accept link expires in 7 days and works once. Until they accept, you can sign in and see a waiting page.
              You cannot enter a wave, you have no public profile, and you are not on a board. We do not keep edition,
              country, city, or a wallet until they accept.
            </p>
            <p>
              After they accept, and while you are under 18, your waves can be judged and your nickname can appear on a
              board. There is no public video and no public profile. Those pages ask search engines not to index them.
              You cannot follow or be followed, your judging name stays hidden, and we do not store a wallet. On your 18th
              birthday the age limits can end only after you opt in yourself. Nothing from the minor years is published
              on its own. The guardian&apos;s deletion link uses the same
              deletion as any other account. We keep the acceptance record — the time, the network address, the browser,
              the guardian&apos;s email, and the terms version — even if the account is later deleted.
            </p>
          </>
        )}
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Entries</h2>
        <p>
          Entry is free. Ocean and pool waves are not charged. A pool verification toll may be switched on later in
          the season; while it is off, athletes pay nothing. One wave per week in each modality. Wave Pool is a
          modality and uses the same cap. There is no banking of unused weeks.
        </p>
        <p>
          Every upload must be your original footage of a wave ridden in the current season, and it must never have
          been posted on any social network or other platform. You confirm that when you enter. The same wave cannot
          be entered twice, and it cannot be entered in a second modality, including a copy that was saved again,
          trimmed, or cropped. The clip has to fit the modality you chose.
        </p>
        <p>
          Reposting an old wave, or a wave that was already published anywhere, is a breach of these terms and leads
          to a ban. GSR may refuse the entry, remove it, and close the account. A signed-in surfer or judge may
          report a wave that was already published. The desk reviews that report.
        </p>
        <p>
          When you upload, you tick two statements: that you are the surfer in the wave, and that you filmed it or
          have the filmer&apos;s permission. Those ticks grant GSR a non-exclusive license to display, rank, and
          promote the wave. Authorship stays with the surfer and the filmer. Each tick is stored with the time and the
          terms version, as is your acceptance of these terms at signup and at upload.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Judging</h2>
        <p>
          To be judged, you judge. An entry joins Monday&apos;s verdict when this week&apos;s ballot queue is
          complete. You place waves into your own list. You do not place your own division or a declared
          clubmate&apos;s. The screen does not show the surfer. Monday takes the median of the panels that reached
          three sealed places. A wave is ranked only when at least seven distinct calibrated judges, qualified for
          that wave&apos;s title, have sealed a place. That number is seven unless GSR_VERDICT_QUORUM sets another
          whole number. A wave that is short of the quorum is not ranked. It rolls to the next Monday and stays in
          the queue. Once the quorum is in, that panel&apos;s verdict is final. It is the judges&apos; sole
          prerogative. There is no second judgment, no appeal, and no reopening of the queue after the verdict. GSR
          guarantees the process: that the quorum of qualified judges actually judged, and that the votes stay sealed
          and can be checked. GSR does not judge the merit and does not replace the panel&apos;s place. Places become
          season points on the published curve. Judges are not named. Each judged wave has a public receipt: a stable
          pseudonym, the eye score at the time of the vote, the duel tallies, and the hashes anyone can recompute.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Points and prize money</h2>
        <p>
          Season points are calculated from published places and can change until the season closes, because the
          field size changes. Prize-money fields stay in the product so a later sponsor can fill them. A blank is not
          an amount you are owed. A published place is not corrected, re-judged, or replaced.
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
          A report that a wave was seen before is a report, not proof. The desk may suspend the account while it is
          reviewed. Suspension is preventive. We email notice and you have a written defense, seven days unless
          GSR_DEFENSE_DAYS sets another window. A permanent ban is a later recorded decision with a written reason.
          That decision is not final in the way a ranking is final. The ranking verdict stays the judges&apos; place
          and is not reopened by a suspension or a ban.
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
