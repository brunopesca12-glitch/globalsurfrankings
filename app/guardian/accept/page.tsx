import type { Metadata } from "next";
import Link from "next/link";
import { acceptGuardianConsent } from "@/app/actions/guardian";
import { TERMS_VERSION } from "@/lib/legal";

export const metadata: Metadata = { title: "Guardian acceptance", robots: { index: false, follow: false } };

export default async function GuardianAcceptPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string; done?: string }>;
}) {
  const query = await searchParams;
  if (query.done === "1") {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="font-serif text-5xl">Accepted</h1>
        <p className="mt-4 text-ink/80">
          The account can enter waves. Until the surfer turns 18, the ranking shows a nickname only. There is no public
          video and no public profile.
        </p>
      </div>
    );
  }
  const token = query.token ?? "";
  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Guardian</p>
      <h1 className="mt-2 font-serif text-5xl">Accept this account</h1>
      <p className="mt-4 text-ink/80">
        You are accepting the Terms of Use, version {TERMS_VERSION}, for a surfer aged 13 to 17. The link works once.
      </p>
      {query.error === "terms" ? <p className="mt-4 text-sm text-stamp">Tick the box to agree to the Terms of Use.</p> : null}
      {query.error === "invalid" ? (
        <p className="mt-4 text-sm text-stamp">This link is invalid, expired, or already used.</p>
      ) : null}
      <form action={acceptGuardianConsent} className="mt-8 space-y-4">
        <input type="hidden" name="token" value={token} />
        <label className="flex items-start gap-2 text-sm">
          <input className="mt-1" type="checkbox" name="terms" required />
          <span>
            I am the guardian, and I agree to the{" "}
            <Link href="/terms" className="text-ocean">
              Terms of Use
            </Link>{" "}
            for this account.
          </span>
        </label>
        <button className="bg-ocean px-4 py-2 text-paper" type="submit">
          Accept
        </button>
      </form>
    </div>
  );
}
