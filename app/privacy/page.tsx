import type { Metadata } from "next";
import { LegalDraft } from "@/components/LegalDraft";
import { readMinimumAge } from "@/lib/min-age";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  const adultsOnly = readMinimumAge() === 18;
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <LegalDraft />
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Global Surf Rankings</p>
      <h1 className="mt-2 font-serif text-5xl">Privacy Policy</h1>
      <p className="mt-4 text-sm text-ink/60">Version 2026-11-26. This policy describes gsr.surf and globalsurfrankings.com.</p>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Who we are</h2>
        <p>
          Global Surf Rankings operates the circuit at gsr.surf. For privacy requests, email privacy@gsr.surf. We are
          the controller of the account and entry data described here.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">What we collect</h2>
        <p>When you create an account or enter a wave, we collect:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>A nickname, email, and a hashed password. We do not store the password itself, and we do not ask for a legal name.</li>
          <li>Date of birth, so we can check the age bands and place you in a division. You cannot change it. The desk can.</li>
          {adultsOnly ? null : (
            <li>For ages 13 to 17, a guardian&apos;s email. After they accept, we store the time, network address, browser, that email, and the terms version. That record stays if the account is deleted.</li>
          )}
          <li>Country, and optionally city, club, a short note, and hashtags.</li>
          <li>A public wallet network and address, if you choose to save one. Never a seed phrase or a private key.</li>
          <li>Video files or links you upload, a cryptographic hash of the file, and perceptual hashes of sampled frames.</li>
          <li>The unpublished-wave statement you tick, and the terms version and timestamp of your acceptance, on the account and on the entry.</li>
          <li>Judging ballots: which waves you compared and the order you saved. Individual ballots are not published.</li>
          <li>Reports that a wave was already published, and desk notes on review.</li>
        </ul>
        <p>
          The server also receives standard technical data: IP address, browser type, and the time of the request, in
          host logs. Sign-in uses a session cookie.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Why</h2>
        <p>
          We use this data to run the account, assign the division, accept or refuse an entry, detect duplicate or
          already published footage, run peer judging, publish places and season points, keep the prize-money columns
          ready for a later sponsor, and secure the site. The legal bases are the contract (providing the circuit you
          signed up for), legitimate interests (integrity of the rankings, security, and abuse reports), and consent
          where we ask for it, including the terms tick and the unpublished-wave statement.
        </p>
        <p>
          Date of birth is used for the age check and the division. It is not shown on a public page.{" "}
          {adultsOnly
            ? "The public profile shows the division, nickname, and the fields you choose to display."
            : "From age 18 the public profile shows the division, nickname, and the fields you choose to display. Under 18, after a guardian accepts, the boards show the nickname only."}
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Video checks</h2>
        <p>
          Frames from an upload may be sent to a vision model to see whether the clip fits the title. A clear miss is
          refused. An unsure read is kept and marked pending review. If that check is not configured, the wave is
          still accepted and marked pending review. We do not use the frames to train a public model of our own. The
          provider processes the frames to answer that check.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Wallets and prize money</h2>
        <p>
          A wallet address is a public payment destination you type in. We store it so a future prize payment could
          be addressed to you. While prize money is unpublished we do not send funds and we do not show an invented
          balance. Wallet addresses you save can appear on a later payment instruction. Do not save an address you do
          not control.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Who we share with</h2>
        <p>We use processors to host the product:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>Vercel, for the application and, when configured, file storage.</li>
          <li>Neon, for the Postgres database.</li>
          <li>
            Resend, to send password-reset email
            {adultsOnly ? "" : " and guardian email"} from no-reply@gsr.surf, when that mail is configured. If it is
            not sent, we keep the message to send later.
          </li>
          <li>A vision-model provider, only for the title check described above, when a key is set.</li>
        </ul>
        <p>
          We do not sell personal data. We share it if the law requires, or to investigate a ban for a published or
          duplicated wave. Public pages show your name, division, points, places, and the videos you entered.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">How long</h2>
        <p>
          Account data and entries stay for the season and for as long as the rankings that depend on them are
          published. Password-reset tokens expire after 60 minutes and are single-use. Host logs are kept for
          security for a limited period. You can ask us to delete an account. We may retain a record of a ban, and
          the hashes needed to keep a banned wave from being entered again.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Your rights</h2>
        <p>
          You can ask for access, correction, or deletion from your profile. That files a request and sends a
          confirmation email when mail is configured. The desk works the list. Email privacy@gsr.surf as well. Sex
          and date of birth stay fixed after signup because they define the division; a correction of a mistake is
          still available through that request.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Children</h2>
        {adultsOnly ? (
          <p>You must be 18 or older. We do not open an account for anyone under 18.</p>
        ) : (
          <>
            <p>
              You must be 13 or older. We do not open an account for anyone under 13. Ages 13 to 15 and ages 16 to 17 need
              a guardian&apos;s acceptance before the account can enter a wave. Until that acceptance, the account can sign
              in and cannot judge, enter a wave, or appear on a board. A pending account whose accept link has expired is
              deleted by a daily job. The surfer can ask us to send a new link while the account is still pending.
            </p>
            <p>
              After acceptance, the account is ranked under a nickname. There is no public video and no public profile.
              Those pages are not in the sitemap. Search engines are asked not to index the card, the file, and the
              guardian pages. City, club, a note, and hashtags are not kept for a minor, and the public name is a nickname,
              not a full legal name. We do not store a wallet, and a minor is not paid and does not sit in a paid judging
              college. On the 18th birthday the profile and videos stay private until the surfer opts in.
            </p>
            <p>
              The guardian&apos;s acceptance is separate from the Terms of Use. It says that judges see the video, that the
              public profile stays closed, and that the consent record is kept for five years and then deleted. The record
              holds the time, the network address, the browser, the guardian&apos;s email, and a keyed hash of the
              surfer&apos;s email. The guardian can revoke that acceptance or delete the account from the link in the email,
              including after the one-year delete link has expired. Revocation removes the videos and returns the account
              to waiting.
            </p>
          </>
        )}
        <p>
          A large upload goes straight into private file storage. That address cannot be fetched without the store
          token, and it is not a public link. The server reads it with that token, remuxes the file, and deletes it.
          If the entry is refused, the file is deleted before the error is shown. If the upload is abandoned, a daily
          job deletes those private files after 24 hours. They are never given a public URL, and there is no public
          window. The remux is what we keep. It is served only through the site after an access check, or, for a
          private original that must be handed out, through a signed link that lasts five minutes. We do not store
          coordinates on the entry.{" "}
          {adultsOnly
            ? "Coordinates drawn on the picture are not removed, and a visible overlay is sent to review."
            : "Coordinates drawn on the picture are not removed; a minor must confirm the picture has none, and a visible overlay is sent to review."}{" "}
          If the remux cannot be made, the original stays
          in private storage with no public URL.{" "}
          {adultsOnly
            ? "A private original is kept for 90 days, unless GSR_ORIGINAL_RETENTION_DAYS sets another number."
            : "A minor's private original is kept for 30 days. Everyone else's is kept for 90 days, unless GSR_ORIGINAL_RETENTION_DAYS sets another number."}
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Transfers and changes</h2>
        <p>
          Hosts may process data outside your country, including in the United States, under their own terms and
          safeguards. We will update this policy when the practice changes, and we will change the version date at
          the top. The session cookie is essential for sign-in. We do not use it for advertising.
        </p>
      </section>

      <section className="mt-10 space-y-3 border border-stamp px-4 py-4 leading-relaxed text-ink/85">
        <p className="text-xs uppercase tracking-[0.22em] text-stamp">Draft</p>
        <h2 className="font-serif text-3xl text-ink">Controller</h2>
        <p>
          DRAFT. The controller&apos;s legal name, registration, and address will be written here before launch. Until
          that text is approved, privacy@gsr.surf is the contact.
        </p>
        <h2 className="font-serif text-3xl text-ink">Encarregado (DPO)</h2>
        <p>DRAFT. The encarregado&apos;s name and a dedicated contact will be published here. Interim contact: privacy@gsr.surf.</p>
        <h2 className="font-serif text-3xl text-ink">Retention</h2>
        <p>
          DRAFT. Account data is kept while the account is open and for the period a deletion request needs. A private
          original video, which may contain location, is kept for 90 days (GSR_ORIGINAL_RETENTION_DAYS) and is not on a
          public URL. The public copy has no location metadata. Published places and the receipt hashes are kept as the
          ranking record.
        </p>
        <h2 className="font-serif text-3xl text-ink">International transfer</h2>
        <p>
          DRAFT. The application is hosted on Vercel and the database on Neon, in the United States. That is an
          international transfer under LGPD article 33. The lawful basis and the safeguards will be named here before
          launch.
        </p>
        <h2 className="font-serif text-3xl text-ink">How to ask</h2>
        <p>
          DRAFT. Access, correction, and deletion start on your profile. You can also email privacy@gsr.surf. The desk
          list is the queue that carries the request out.
        </p>
      </section>
    </div>
  );
}
