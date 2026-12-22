import type { Metadata } from "next";
import Link from "next/link";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { getLocale } from "@/lib/locale";
import { correctBirthDate } from "@/app/actions/profile";
import { qaOverrideBirthDate } from "@/app/actions/qa-harness";
import { resolveDataRequest } from "@/app/actions/privacy-request";
import { auth } from "@/lib/auth";
import { adminSignedInWithPasskey } from "@/lib/admin-passkey";
import { prisma } from "@/lib/db";
import { harnessAllowed } from "@/lib/qa-clock";
import { PRIVACY_ERASE_FAILED } from "@/lib/notices";

export const metadata: Metadata = { title: "Privacy requests" };

export default async function PrivacyDeskPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const session = await auth();
  if (!session?.user) return redirectToSignIn(await getLocale());
  if (!adminSignedInWithPasskey(session)) {
    return (
      <div className="mx-auto max-w-xl px-5 py-12">
        <h1 className="font-serif text-5xl">Desk only</h1>
      </div>
    );
  }
  const query = await searchParams;
  const rows = await prisma.dataRequest.findMany({
    include: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">
        <Link href="/admin/review" className="hover:text-ocean">
          Desk
        </Link>
      </p>
      <h1 className="mt-2 font-serif text-5xl">Privacy requests</h1>
      <p className="mt-4 text-ink/75">Access, correction, and deletion. Mark a row done after it is carried out.</p>
      {query.error ? (
        <p className="mt-4 text-sm text-stamp" role="alert">
          {PRIVACY_ERASE_FAILED}
        </p>
      ) : query.saved === "erased" ? (
        <p className="mt-4 text-sm text-stamp" role="status">
          The account was deleted. The new date of birth is below the minimum age.
        </p>
      ) : query.saved ? (
        <p className="mt-4 text-sm text-ocean">Marked done.</p>
      ) : null}
      <form action={correctBirthDate} className="mt-8 space-y-3 border border-line bg-white px-4 py-4 text-sm">
        <h2 className="font-serif text-2xl">Date of birth</h2>
        <p className="text-ink/70">The athlete cannot change this. Only the desk can.</p>
        <label className="block">
          Email
          <input className="mt-1 w-full border border-line px-3 py-2" name="email" type="email" required />
        </label>
        <label className="block">
          Date of birth
          <input className="mt-1 w-full border border-line px-3 py-2" name="birthDate" type="date" required />
        </label>
        <label className="block">
          Reason
          <input className="mt-1 w-full border border-line px-3 py-2" name="reason" required minLength={8} />
        </label>
        <button className="border border-line px-3 py-2" type="submit">
          Save date
        </button>
      </form>
      {harnessAllowed() ? (
        <form action={qaOverrideBirthDate} className="mt-8 space-y-3 border border-line bg-white px-4 py-4 text-sm">
          <h2 className="font-serif text-2xl">QA clock</h2>
          <p className="text-ink/70">
            Preview and local only. Sets the date of birth and skips the desk age plan. Refused when VERCEL_ENV is
            production.
          </p>
          <label className="block">
            Email
            <input className="mt-1 w-full border border-line px-3 py-2" name="email" type="email" required />
          </label>
          <label className="block">
            Date of birth
            <input className="mt-1 w-full border border-line px-3 py-2" name="birthDate" type="date" required />
          </label>
          <button className="border border-line px-3 py-2" type="submit">
            Override date
          </button>
        </form>
      ) : null}
      <ul className="mt-8 space-y-3">
        {rows.length === 0 ? <li className="text-sm text-ink/60">No requests.</li> : null}
        {rows.map((row) => (
          <li key={row.id} className="border border-line bg-white px-4 py-4 text-sm">
            <p>
              {row.kind} · {row.user.name} · {row.user.email}
            </p>
            <p className="mt-1 text-ink/70">{row.note || "No note."} {row.emailSent ? "Confirmation emailed." : "Confirmation email was not sent."}</p>
            <p className="mt-1 text-ink/50">{row.status}</p>
            {row.status === "OPEN" ? (
              <form action={resolveDataRequest} className="mt-2">
                <input type="hidden" name="id" value={row.id} />
                <button className="border border-line px-3 py-2" type="submit">
                  Mark done
                </button>
              </form>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
