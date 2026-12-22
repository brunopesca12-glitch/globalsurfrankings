import type { Metadata } from "next";
import { ART16_EN } from "@/lib/art16";
import { languageAlternates } from "@/lib/alternates";
import { GUARDIAN_VIDEO_LICENSE_VERSION } from "@/lib/guardian";
import { readMinimumAge } from "@/lib/min-age";
import { controllerLabel } from "@/lib/public-site";

export const metadata: Metadata = { title: "Privacy Policy", alternates: languageAlternates("/privacy") };

export default function PrivacyPage() {
  const adultsOnly = readMinimumAge() === 18;
  const controller = controllerLabel("en");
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
          by the individual {controller}, resident in Brazil. He is the controller of the personal data
          described here (LGPD, art. 5, VI). There is no company yet. &ldquo;GSR&rdquo; and &ldquo;Global Surf
          Rankings&rdquo; are not a company.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Encarregado (DPO)</h2>
        <p>
          The operator himself, {controller}, acts as encarregado. Channel: privacy@gsr.surf.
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
          <li>The identifier from Google, Apple, or the passkey; the email, including the hidden relay email of Apple; the handle; the country; the gender division; the date of birth, encrypted and never displayed, with only the division shown in public; for ages 13 to 17, the guardian&apos;s email; and, if you choose, a real name, a photo, and Instagram. We do not store a password, a phone number, an address, an identity document, or payment data.</li>
          <li>Date of birth, given in the second step of first access, stored encrypted and never displayed. It is used for the division. You cannot change it. A mistake can be corrected.</li>
          {adultsOnly ? null : (
            <li>
              For ages 13 to 17, a guardian&apos;s email. Storing that email does not hold the account.
            </li>
          )}
          <li>
            Gender division and country, when an athlete record is opened. That record opens at once for every age. City, club, a short note, and hashtags follow the same rule as for an adult, at every age.
          </li>
          <li>Video files or links you upload, a cryptographic hash of the file, and perceptual hashes of sampled frames.</li>
          <li>
            The submission declaration you tick: that you are the             surfer, that you hold the rights to the footage, and that the wave was ridden during the current season. A minor accepts the terms and grants the same license as an adult.
          </li>
          <li>Judging ballots: which waves you inserted into your list and the order you saved. {ART16_EN}</li>
          <li>Reports that a wave is not from the current season, and notes on that review.</li>
          <li>When a judge opens a minor&apos;s video, the judge&apos;s account, the entry, and the time.</li>
        </ul>
        <p>
          The server also receives standard technical data: IP address, browser type, and the time of the request, in
          host logs. IP address records are deleted after 30 days. Sign-in uses a session cookie.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Why</h2>
        <p>
          We use this data to run the account, assign the division, accept or refuse an entry, detect a duplicate of a wave already in GSR or
          footage that is not from the current season, run peer judging, publish places and season points, and secure the site. The legal bases are the contract (providing the circuit you
          signed up for), legitimate interests (integrity of the rankings, security, and abuse reports), and consent
          where we ask for it, including the terms tick and the submission declaration.
        </p>
        <p>
          Date of birth is used for the age check and the division. It is not shown on a public page.{" "}
          {adultsOnly
            ? "The public profile shows the division, nickname, and the fields you choose to display."
            : "The public profile shows the division, nickname, and the fields you choose to display, at every age."}
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Video checks</h2>
        <p>
          Every uploaded wave goes through an automated technical check of frames from the file, including waves
          entered by surfers under 18. The same technical checks apply to every athlete. A wave that needs a person
          is held out of judging until that review is done. We do not use the frames to train a public model of our
          own. The vision-model provider processes the frames to answer the check.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Who we share with</h2>
        <p>We use processors to host the product:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>The host of the application and, when configured, file storage.</li>
          <li>The host of the database.</li>
          <li>
            The service that sends account email from no-reply@gsr.surf. If it is
            not sent, we keep the message to send later.
          </li>
          <li>A vision-model provider, only for the automatic check of frames described above, when that check is on.</li>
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
          published. IP address records are deleted after 30 days. Host logs are kept for
          security for a limited period. You can ask us to delete an account. We may retain a record of a ban, and
          the hashes needed to keep a banned wave from being entered again. The judge-access log is kept for five years and then deleted.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Your rights</h2>
        <p>
          You can ask for access, correction, or deletion from your profile. We answer within 15 days. Deletion
          removes or anonymizes the account. A published ranking is not reopened. We may keep a record of a ban, and
          the hashes that stop a banned wave from being entered again. That files a request. We work the list.
          Email privacy@gsr.surf as well. Sex and date of
          birth stay fixed after signup because they define the division; a correction of a mistake is still available
          through that request. You can ask about the judge-access log; we delete it after 5 years, including after the minor&apos;s account, the entry, or the judge&apos;s account is deleted.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Children</h2>
        {adultsOnly ? null : (
          <>
            <p>
              A minor, including under 13, has the same experience as an adult. No account waits for a guardian. For ages 13 to 17, a guardian&apos;s email may be stored.
            </p>
            <p>
              The profile and the video of a minor are public as they are for an adult. Step-Off Tube, Big Wave Paddle-In and Big Wave Tow-In are open from age 18.
            </p>
            <p>
              When a judge opens a minor&apos;s video, the log keeps the judge&apos;s account, the
              entry, and the time. The purpose is to record access to a minor&apos;s image and to protect the minor,
              under LGPD art. 7, VI and IX, and art. 14. If the minor&apos;s account or the entry is deleted first, the link to the minor is removed. What remains is a pseudonymous identifier of the entry, the judge and the time. If the judge&apos;s account is deleted, the judge remains only as a pseudonymous identifier. In both cases the record is deleted after 5 years.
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
            : "Coordinates drawn on the picture are not removed, and a visible overlay is sent to review."}{" "}
          If the remux cannot be made, the original stays in private storage with no public URL.{" "}
          {adultsOnly
            ? "The original stays private until the season audit closes, and is then deleted."
            : "The original stays private until the season audit closes, and is then deleted."}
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
