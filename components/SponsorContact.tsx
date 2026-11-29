"use client";

import { sponsorFormEnabled } from "@/lib/public-site";

const field = "mt-1 w-full border border-line bg-white px-3 py-2 outline-none focus:border-ocean";

/**
 * Interest note by default.
 * Privacy notice, held until the partnerships mailbox exists and forwards:
 * purpose is to reply about the Founding Presenter seat, under /privacy,
 * and the message is not passed on for commercial purposes.
 * The address stays out of the HTML until that mailbox is confirmed.
 */
export function SponsorContact() {
  if (!sponsorFormEnabled()) {
    return <p>The partnerships channel will be announced on this page.</p>;
  }

  return (
    <form className="mt-4 space-y-4 border border-line bg-white px-4 py-4" onSubmit={(event) => event.preventDefault()}>
      <label className="block text-sm">
        Name
        <input className={field} name="name" autoComplete="name" required />
      </label>
      <label className="block text-sm">
        Email
        <input className={field} name="email" type="email" autoComplete="email" required />
      </label>
      <label className="block text-sm">
        Message
        <textarea className={field} name="message" rows={5} required />
      </label>
      <button className="min-h-11 bg-ocean px-4 py-3 text-paper" type="button">
        Send
      </button>
    </form>
  );
}
