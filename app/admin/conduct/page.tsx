import type { Metadata } from "next";
import Link from "next/link";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { getLocale } from "@/lib/locale";
import { decideConduct, voidPlacedWave } from "@/app/actions/conduct";
import { auth } from "@/lib/auth";
import { adminSignedInWithPasskey } from "@/lib/admin-passkey";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Conduct" };

export default async function ConductPage({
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
  const cases = await prisma.conductCase.findMany({
    include: { user: { select: { name: true, email: true, suspendedAt: true, bannedAt: true } } },
    orderBy: { createdAt: "desc" },
    take: 40,
  });

  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">
        <Link href="/admin/review" className="hover:text-ocean">
          Review
        </Link>
      </p>
      <h1 className="mt-2 font-serif text-5xl">Suspension and ban</h1>
      <p className="mt-4 max-w-2xl text-ink/75">
        A report is not proof. Suspension is preventive. A one-year ban needs this recorded decision, with a reason,
        after notice and the defense window. A published ranking stays as published, except when proven fraud voids a
        placed wave and its points. That ranking is then recalculated.
      </p>
      <form action={voidPlacedWave} className="mt-6 flex flex-wrap items-end gap-2 border border-line bg-white px-4 py-4">
        <label className="block text-sm">
          Placed wave
          <input className="mt-1 block border border-line px-3 py-2" name="entryId" required />
        </label>
        <button className="min-h-11 border border-line px-3" type="submit">
          Void for proven fraud
        </button>
      </form>
      {query.saved === "decided" ? <p className="mt-4 text-sm text-ocean">Decision recorded.</p> : null}
      {query.saved === "voided" ? <p className="mt-4 text-sm text-ocean">Wave voided. The ranking was recalculated.</p> : null}
      {query.error ? <p className="mt-4 text-sm text-stamp">Write a reason before you decide.</p> : null}
      <ul className="mt-8 space-y-4">
        {cases.length === 0 ? <li className="text-sm text-ink/60">No cases.</li> : null}
        {cases.map((row) => (
          <li key={row.id} className="border border-line bg-white px-4 py-4">
            <p>
              {row.user.name} <span className="text-ink/50">{row.user.email}</span>
            </p>
            <dl className="mt-2 grid gap-1 text-sm text-ink/75">
              <div>Notice sent: {row.noticeSentAt ? row.noticeSentAt.toISOString() : "Not sent"}</div>
              <div>Defense received: {row.defenseAt ? row.defenseAt.toISOString() : "Not received"}</div>
              <div>Decision: {row.decidedAt ? row.decidedAt.toISOString() : "Not decided"}</div>
              <div>Defense due {row.defenseDueAt.toISOString().slice(0, 10)}.</div>
            </dl>
            {row.defenseText ? <p className="mt-2 text-sm">{row.defenseText}</p> : <p className="mt-2 text-sm text-ink/50">No defense yet.</p>}
            {row.status === "DECIDED" ? (
              <p className="mt-2 text-sm">
                {row.decision}: {row.decisionReason}
              </p>
            ) : (
              <form action={decideConduct} className="mt-3 space-y-2">
                <input type="hidden" name="caseId" value={row.id} />
                <label className="block text-sm">
                  Reason
                  <textarea className="mt-1 w-full border border-line px-3 py-2" name="reason" required rows={3} />
                </label>
                <div className="flex gap-2">
                  <button className="min-h-11 border border-line px-3" name="decision" value="RESTORE" type="submit">
                    Restore
                  </button>
                  <button className="min-h-11 border border-line px-3" name="decision" value="BAN" type="submit">
                    Ban for one year
                  </button>
                </div>
              </form>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
