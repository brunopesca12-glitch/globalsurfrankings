import type { Metadata } from "next";
import Link from "next/link";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { getLocale } from "@/lib/locale";
import { auth } from "@/lib/auth";
import { adminSignedInWithPasskey } from "@/lib/admin-passkey";
import { ACTIVE_JUDGING_DAYS, getCollegeComposition, MEMBER_LIST_CAP, type InviteRow } from "@/lib/college-composition";
import { GenerateInvite, InviteRowActions } from "@/components/admin/InviteControls";

export const metadata: Metadata = { title: "Colleges" };
export const dynamic = "force-dynamic";

const day = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : "—");

const STATE_LABEL: Record<InviteRow["state"], string> = {
  PENDING: "Invited, not accepted",
  ACCEPTED: "Accepted",
  DEACTIVATED: "Deactivated",
  SEATED_BY_DESK: "Seated by the desk",
};

export default async function CollegesPage() {
  const session = await auth();
  if (!session?.user) return redirectToSignIn(await getLocale());
  if (!adminSignedInWithPasskey(session)) {
    return (
      <div className="mx-auto max-w-xl px-5 py-12">
        <h1 className="font-serif text-5xl">Admin only</h1>
        <p className="mt-4">This account cannot see the colleges.</p>
      </div>
    );
  }

  const colleges = await getCollegeComposition();

  return (
    <div className="mx-auto max-w-5xl px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Desk</p>
      <h1 className="mt-2 font-serif text-5xl">Colleges</h1>
      <p className="mt-4 max-w-2xl text-ink/75">
        Who sits in each judging college. Legends and Professionals are by invite: the link has no expiry, the person
        accepts it, and it seats them. &ldquo;Judging&rdquo; means a sealed ballot in the last {ACTIVE_JUDGING_DAYS} days.
      </p>
      <p className="mt-4">
        <Link href="/admin/judge" className="text-ocean">
          Desk
        </Link>
      </p>

      {colleges.map((college) => (
        <section key={college.college} className="mt-10" data-testid={`college-${college.college}`}>
          <h2 className="font-serif text-3xl">{college.label}</h2>
          {college.kind === "invite" ? (
            <>
              <p className="mt-2 text-sm text-ink/70" data-testid={`counts-${college.college}`}>
                {college.counts.invited} invites · {college.counts.accepted} accepted · {college.counts.pending} not accepted ·{" "}
                {college.counts.judging} judging
              </p>
              <GenerateInvite college={college.college} label={college.label} />
              <ul className="mt-4 space-y-3">
                {college.rows.length === 0 ? <li className="text-sm text-ink/60">No invites and no seats yet.</li> : null}
                {college.rows.map((row, index) => (
                  <li key={row.inviteId ?? `seat-${index}`} className="border border-line bg-white px-4 py-3" data-state={row.state}>
                    <p>
                      {row.member ? (
                        <>
                          {row.member.name} <span className="text-ink/50">{row.member.email}</span>
                        </>
                      ) : (
                        row.invited
                      )}
                    </p>
                    <dl className="mt-2 grid gap-1 text-sm text-ink/75 sm:grid-cols-2">
                      <div>Invite: {STATE_LABEL[row.state]}</div>
                      <div>
                        Judging:{" "}
                        {row.state === "ACCEPTED" || row.state === "SEATED_BY_DESK"
                          ? row.judging
                            ? "Yes"
                            : "Not now"
                          : "—"}
                      </div>
                      <div>Invited to: {row.invited}</div>
                      <div>Created: {day(row.createdAt)}</div>
                      <div>Accepted: {day(row.acceptedAt)}</div>
                      <div>Deactivated: {day(row.deactivatedAt)}</div>
                      <div>Sealed ballots: {row.sealedBallots}</div>
                      <div>Last sealed: {day(row.lastSealedAt)}</div>
                    </dl>
                    {row.inviteId && row.state === "PENDING" ? (
                      <div className="mt-3">
                        <InviteRowActions inviteId={row.inviteId} />
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm text-ink/70" data-testid={`counts-${college.college}`}>
                {college.total} members · {college.judging} judging
                {college.total > MEMBER_LIST_CAP ? ` · first ${MEMBER_LIST_CAP} shown` : ""}
              </p>
              <ul className="mt-4 space-y-2">
                {college.rows.length === 0 ? <li className="text-sm text-ink/60">No members.</li> : null}
                {college.rows.map((row) => (
                  <li key={row.userId} className="border border-line bg-white px-4 py-2 text-sm">
                    {row.name} <span className="text-ink/50">{row.email}</span> · sealed {row.sealedBallots} · last{" "}
                    {day(row.lastSealedAt)} · {row.judging ? "judging" : "not judging now"}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      ))}
    </div>
  );
}
