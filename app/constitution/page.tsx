import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function ConstitutionPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <div className="space-y-3 leading-relaxed text-ink/80">
        <p>
          The Season One Constitution will be published on this page after legal review and approval, and before the
          season opens on 1 January 2027. The public version will be v1.2, targeted by 23 December 2026, with a public list of pre-publication corrections v1.1 → v1.2.
        </p>
        <p>
          Until then, the rules that run on the site are in the{" "}
          <Link href="/rules" className="text-ocean hover:underline">Rules</Link>.
        </p>
      </div>
    </div>
  );
}
