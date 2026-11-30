import type { Metadata } from "next";
import { languageAlternates } from "@/lib/alternates";
import { copy } from "@/lib/i18n";
import { readMinimumAge } from "@/lib/min-age";

export const metadata: Metadata = { title: "Privacy Policy", alternates: languageAlternates("/privacy") };

export default function PrivacyPage() {
  const adultsOnly = readMinimumAge() === 18;
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <p>Draft — under legal review; final version before launch</p>
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Global Surf Rankings</p>
      <h1 className="mt-2 font-serif text-5xl">Privacy Policy</h1>
      <p className="mt-4 text-sm text-ink/60">Version 2026-11-29. This policy describes gsr.surf and globalsurfrankings.com.</p>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Who we are</h2>
        <p>
          Global Surf Rankings operates the circuit at gsr.surf. For privacy requests, email privacy@gsr.surf.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Controller</h2>
        <p>
          GSR — Global Surf Rankings (gsr.surf, globalsurfrankings.com and related domains) is operated in his own name
          by the individual {"{{CONTROLADOR_NOME}}"}, resident in Brazil. He is the controller of the personal data
          described here (LGPD, art. 5, VI). There is no company yet. &ldquo;GSR&rdquo; and &ldquo;Global Surf
          Rankings&rdquo; are not a company.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Encarregado (DPO)</h2>
        <p>
          The operator himself, {"{{CONTROLADOR_NOME}}"}, acts as encarregado. Channel: privacy@gsr.surf.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">International transfer</h2>
        <p>
          Our processors handle data in the United States and possibly elsewhere. Transfers rely on LGPD art. 33. The
          lawful basis and safeguards will be named here before launch.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">What we collect</h2>
        <p>When you create an account or enter a wave, we collect:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>A nickname, email, and a hashed password. We do not store the password itself, and we do not ask for a legal name.</li>
          <li>Date of birth, so we can check the age bands and place you in a division. You cannot change it. A mistake can be corrected.</li>
          {adultsOnly ? null : (
            <li>
              For ages 13 to 17, a guardian&apos;s email, and the time you acknowledged that the guardian will accept
              the terms. That tick is an acknowledgement, not your acceptance. We do not store a terms acceptance or a
              terms version on your account at signup. When the guardian accepts, the consent record stores the time,
              the network address, the browser, the guardian&apos;s email, the guardian&apos;s name, the relationship,
              and the terms version. That record stays if the account is deleted.
            </li>
          )}
          <li>
            Gender division and country, when an athlete record is opened. City, club, a short note, and hashtags are
            stored only for a user aged 18 or over whose public profile is open.
            {adultsOnly
              ? null
              : " For ages 13 to 17 that record is opened only after a guardian accepts. A 13-to-17 signup does not store city, club, a note, or hashtags."}
          </li>
          <li>Video files or links you upload, a cryptographic hash of the file, and perceptual hashes of sampled frames.</li>
          <li>
            The unpublished-wave statement you tick. If you are 18 or older, the terms version and the time of your
            acceptance, on the account and on the entry, at signup and at each entry, and the time and version of the
            license your two video ticks grant.
            {adultsOnly
              ? null
              : " If you are 13 to 17, acceptance and the video license belong to the guardian. That license covers judging and ranking only, not public display or promotion. The guardian consent record stores the license text and its version. Your entry ticks only declare that you are the surfer and that you filmed the wave or have permission. We store the time of those acknowledgements on the entry. We do not store a license, a terms acceptance, or a terms version on your account."}
          </li>
          <li>Judging ballots: which waves you compared and the order you saved. Individual ballots are not published.</li>
          <li>Reports that a wave was already published, and notes on that review.</li>
          {adultsOnly ? null : (
            <li>When a judge opens a minor&apos;s video, the judge&apos;s account, the entry, and the time.</li>
          )}
        </ul>
        <p>
          The server also receives standard technical data: IP address, browser type, and the time of the request, in
          host logs. Sign-in uses a session cookie. While you judge, each video that is served sets its own cookie.
          The name starts with gsr-w- and is an opaque code for your account, the ballot, and the clip. The value is
          the time that video was served, signed so it cannot be edited. It lasts 2 hours, is not stored in the
          database, and is set only when that video is served. At most 40 of these cookies are kept. An older single
          cookie named gsr-watch is cleared and is not used. A comparison,
          including the first, and a calibration duel wait until both clips were served and at least 10 seconds have
          passed since the later one. Saving a ranking, seating a finished ballot, or placing a finished ballot waits
          until every video in that set was served and at least 10 seconds have passed since the latest of them. The
          wait is 10 seconds. The site does not use the length of the file.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Why</h2>
        <p>
          We use this data to run the account, assign the division, accept or refuse an entry, detect duplicate or
          already published footage, run peer judging, publish places and season points, and secure the site. The legal bases are the contract (providing the circuit you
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
        <h2 className="font-serif text-3xl text-ink">Who we share with</h2>
        <p>We use processors to host the product:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>The host of the application and, when configured, file storage.</li>
          <li>The host of the database.</li>
          <li>
            The service that sends password-reset email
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
          the hashes needed to keep a banned wave from being entered again. The judge-access log is kept for five years and then deleted.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Your rights</h2>
        <p>
          You can ask for access, correction, or deletion from your profile. We answer within 15 days. Deletion
          removes or anonymizes the account. A published ranking is not reopened. We may keep a record of a ban, and
          the hashes that stop a banned wave from being entered again. That files a request and sends a confirmation
          email when mail is configured. We work the list. Email privacy@gsr.surf as well. Sex and date of
          birth stay fixed after signup because they define the division; a correction of a mistake is still available
          through that request. {copy("en").anpdRight} You can ask about the judge-access log; we delete it after 5 years, including after{" "}
          {adultsOnly ? "the account" : "the minor's account"}, the entry, or the judge&apos;s account is deleted.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">{adultsOnly ? "Age" : "Children"}</h2>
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
              not a full legal name. A minor is not named as a judge. On the 18th birthday the profile
              and videos stay private until the surfer opts in.
            </p>
            <p>
              The minor acknowledges the signup. The guardian accepts the Terms of Use. That acceptance is separate from
              the minor&apos;s acknowledgement. It says that judges see the video, that the public profile stays closed,
              and that the consent record is kept for five years and then deleted. The record holds the time, the
              network address, the browser, the guardian&apos;s email, the guardian&apos;s name, the relationship, the
              terms version, the video-license text, the video-license version 2026-11-29, and a keyed hash of the
              surfer&apos;s email. When a judge opens a minor&apos;s video, the log keeps the judge&apos;s account, the
              entry, and the time. The purpose is to audit access to a minor&apos;s image and to protect the minor,
              under LGPD art. 7, VI and IX, and art. 14. If the minor&apos;s account or the entry is deleted first, the link to the minor is removed. What remains is a pseudonymous identifier of the entry, the judge and the time. If the judge&apos;s account is deleted, the judge remains only as a pseudonymous identifier. In both cases the record is deleted after 5 years. The guardian can revoke that acceptance or delete the account from the link in the email,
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
          If the remux cannot be made, the original stays in private storage with no public URL.{" "}
          {adultsOnly
            ? "A private original is kept for 90 days."
            : "A minor's private original is kept for 30 days. Everyone else's is kept for 90 days."}
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Transfers and changes</h2>
        <p>
          Hosts may process data outside your country, including in the United States. Safeguards will be named
          before launch (see International transfer). We will update this policy when the practice changes, and we will change the version date at
          the top. The session cookie is essential for sign-in. We do not use it for advertising.
        </p>
      </section>

    </div>
  );
}
