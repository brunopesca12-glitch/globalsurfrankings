import { SPONSOR_EMAIL } from "@/lib/public-site";

const field = "mt-1 w-full border border-line bg-white px-3 py-2 outline-none focus:border-ocean";

/** Opens the visitor's email app. The site does not store the message. */
export function SponsorContact() {
  return (
    <div className="mt-4 border border-line bg-white px-4 py-4">
      <p>
        Email{" "}
        <a className="text-ocean hover:underline" href={`mailto:${SPONSOR_EMAIL}`}>
          {SPONSOR_EMAIL}
        </a>
        . Privacy requests stay at privacy@gsr.surf.
      </p>
      <p className="mt-2 text-sm text-ink/70">
        The form opens your email app with what you typed. GSR does not store it.
      </p>
      <form action={`mailto:${SPONSOR_EMAIL}`} method="post" encType="text/plain" className="mt-4 space-y-4">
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
