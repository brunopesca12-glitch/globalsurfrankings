import Link from "next/link";
import { operatorName, PARTNER_EMAIL, sponsorFormEnabled } from "@/lib/public-site";

const field = "mt-1 w-full border border-line bg-white px-3 py-2 outline-none focus:border-ocean";

/** Interest note by default. The form stays off until the mailbox and the privacy notice are ready. */
export function SponsorContact() {
  const operator = operatorName();
  if (!sponsorFormEnabled()) {
    return (
      <div className="mt-4 border border-line bg-white px-4 py-4">
        <p>This is an expression of interest only. The form is not open yet.</p>
        <p className="mt-3 select-all break-all text-base font-medium text-ink">{PARTNER_EMAIL}</p>
        <p className="mt-3 text-sm text-ink/75">
          We are not selling a sponsorship, a seat, or a slice, and we do not list a price.
        </p>
        <p className="mt-3 text-sm text-ink/75">Privacy requests stay at privacy@gsr.surf.</p>
      </div>
    );
  }

  return (
    <div className="mt-4 grid gap-4 md:grid-cols-[16rem_minmax(0,1fr)] md:items-start">
      <div className="border border-line bg-white px-4 py-4 text-sm leading-relaxed text-ink/80">
        <p>
          Purpose: to receive and answer an expression of interest in future sponsorship. This is not a sale, an
          offer, or a booking of a seat or a slice.
        </p>
        <p className="mt-3">
          {operator
            ? `The operator and data controller are identified as ${operator} in the Privacy Policy.`
            : "The operator and data controller are identified in the Privacy Policy."}{" "}
          The site does not store this form. Your email app sends the message to our inbox. See the{" "}
          <Link href="/privacy" className="text-ocean hover:underline">
            Privacy Policy
          </Link>
          . Privacy requests: privacy@gsr.surf.
        </p>
        <p className="mt-3 text-ink/70">If the form does not open your email app, copy this address.</p>
        <p className="mt-2 select-all break-all text-base font-medium text-ink">{PARTNER_EMAIL}</p>
      </div>
      <form action={`mailto:${PARTNER_EMAIL}`} method="post" encType="text/plain" className="space-y-4 border border-line bg-white px-4 py-4">
        <label className="block text-sm">
          Name
          <input className={field} name="name" autoComplete="name" required />
        </label>
        <label className="block text-sm">
          Email
          <input className={field} name="email" type="email" autoComplete="email" required />
        </label>
        <label className="block text-sm">
          Organization
          <input className={field} name="organization" autoComplete="organization" />
        </label>
        <label className="block text-sm">
          Message
          <textarea className={field} name="message" rows={5} required />
        </label>
        <button className="min-h-11 w-full bg-ocean px-4 py-3 text-paper sm:w-auto" type="submit">
          Email us
        </button>
      </form>
    </div>
  );
}
