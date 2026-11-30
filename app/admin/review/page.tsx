import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { clearReview, dismissFlag, removeEntry, suspendFromReport } from "@/app/actions/review";
import { REMOVAL_REASONS } from "@/lib/removal-reasons";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { submissionStatus } from "@/lib/submission-check";
import { waveVisionFromEnv } from "@/lib/vision";

export const metadata: Metadata = { title: "Review waves" };

const button = "border border-line px-3 py-2 text-sm";

function RemovalReason() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select name="reason" required className="border border-line bg-white px-2 py-2 text-sm" defaultValue="">
        <option value="" disabled>
          Choose a reason
        </option>
        {REMOVAL_REASONS.map((reason) => (
          <option key={reason.id} value={reason.id}>
            {reason.en}
          </option>
        ))}
      </select>
      <input
        name="detail"
        maxLength={200}
        placeholder="Other: short text"
        className="border border-line bg-white px-2 py-2 text-sm"
      />
      <span className="text-xs text-ink/60">Do not include a minor&apos;s name or other personal data.</span>
    </div>
  );
}

export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/sign-in");
  if (session.user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-xl px-5 py-12">
        <h1 className="font-serif text-5xl">Desk only</h1>
        <p className="mt-4">This account does not review waves.</p>
      </div>
    );
  }

  const query = await searchParams;
  const vision = waveVisionFromEnv(process.env);
  const [pending, flags] = await Promise.all([
    prisma.entry.findMany({
      where: { reviewStatus: "PENDING_REVIEW" },
      include: {
        athlete: true,
        theme: true,
        keyframes: { select: { id: true, position: true }, orderBy: { position: "asc" } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.publicationFlag.findMany({
      where: { resolvedAt: null },
      include: { user: true, entry: { include: { athlete: true, theme: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  return (
    <div className="mx-auto max-w-4xl px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">
        <Link href="/admin/judge" className="hover:text-ocean">
          Desk
        </Link>
      </p>
      <h1 className="mt-2 font-serif text-5xl">Review waves</h1>
      <p className="mt-4 max-w-2xl text-ink/75">
        A duplicate file is refused at entry. A clear miss on the title is refused too. What lands here was unsure, or
        someone reported that the wave was already posted. There is no automatic check of social networks.
      </p>
      <p className="mt-3 text-sm text-ink/70">
        {vision
          ? `Automatic title check uses ${vision.name}${vision.model ? ` (${vision.model})` : ""}.`
          : "Automatic title check is off. A direct key is used first. Otherwise the Vercel AI Gateway is used when AI_GATEWAY_API_KEY or the Vercel login token is present. Until then, new waves are marked pending review."}
      </p>
      {query.saved === "cleared" ? <p className="mt-4 text-sm text-ocean">Wave marked checked.</p> : null}
      {query.saved === "flag" ? <p className="mt-4 text-sm text-ocean">Report closed.</p> : null}
      {query.saved === "removed" ? <p className="mt-4 text-sm text-ocean">Wave removed.</p> : null}
      {query.saved === "defense" ? (
        <p className="mt-4 text-sm text-ocean">Defense window opened. The wave stays on the board.</p>
      ) : null}
      {query.saved === "suspended" ? (
        <p className="mt-4 text-sm text-ocean">Account suspended. Notice is emailed when mail is configured. The ranking stands.</p>
      ) : null}
      {query.error === "placed" ? (
        <p className="mt-4 text-sm text-stamp">That wave already has a place, so it was left on the board.</p>
      ) : null}
      {query.error === "reason" ? <p className="mt-4 text-sm text-stamp">Choose a reason from the list.</p> : null}
      {query.error === "missing" ? <p className="mt-4 text-sm text-stamp">That wave is not on the site.</p> : null}

      <section className="mt-10">
        <h2 className="font-serif text-3xl">Waiting for a person</h2>
        {pending.length === 0 ? <p className="mt-3 text-sm text-ink/60">Nothing is waiting.</p> : null}
        <ul className="mt-4 space-y-3">
          {pending.map((entry) => {
            const status = submissionStatus(entry);
            return (
              <li key={entry.id} className="border border-line bg-white px-4 py-4">
                <p>
                  <Link href={`/videos/${entry.id}`} className="text-ocean">
                    {entry.theme.name}
                  </Link>
                  <span className="text-ink/50"> · {entry.athlete.displayName}</span>
                </p>
                <p className="mt-1 text-sm text-ink/70">{status.note}</p>
                {entry.metadataNote ? <p className="mt-1 text-sm text-ink/70">{entry.metadataNote}</p> : null}
                {entry.capturedAt ? (
                  <p className="mt-1 text-xs text-ink/55">Capture date {entry.capturedAt.toISOString().slice(0, 10)}. Location is not kept on the public file.</p>
                ) : null}
                {entry.keyframes.length > 0 ? (
                  <div className="mt-3 flex gap-2 overflow-x-auto">
                    {entry.keyframes.map((frame) => (
                      <img
                        key={frame.id}
                        alt={`Keyframe ${frame.position + 1}`}
                        src={`/admin/review/frame/${frame.id}`}
                        className="h-24 w-16 shrink-0 object-cover"
                      />
                    ))}
                  </div>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  <form action={clearReview}>
                    <input type="hidden" name="entryId" value={entry.id} />
                    <button className={button} type="submit">
                      Mark checked
                    </button>
                  </form>
                  <form action={removeEntry} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="entryId" value={entry.id} />
                    <RemovalReason />
                    <button className={button} type="submit">
                      Remove this wave
                    </button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Already posted</h2>
        <p className="mt-2 text-sm text-ink/70">
          A report is not proof. Suspending the surfer is preventive. A permanent ban is a later decision with a written reason, after notice and a defense. A published place is not reopened.
        </p>
        {flags.length === 0 ? <p className="mt-3 text-sm text-ink/60">No open reports.</p> : null}
        <ul className="mt-4 space-y-3">
          {flags.map((flag) => (
            <li key={flag.id} className="border border-line bg-white px-4 py-4">
              <p>
                <Link href={`/videos/${flag.entryId}`} className="text-ocean">
                  {flag.entry.theme.name}
                </Link>
                <span className="text-ink/50"> · {flag.entry.athlete.displayName}</span>
              </p>
              <p className="mt-1 text-sm text-ink/70">
                {flag.user.name}
                {flag.note ? ` — ${flag.note}` : ""}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <form action={dismissFlag}>
                  <input type="hidden" name="flagId" value={flag.id} />
                  <button className={button} type="submit">
                    Close report
                  </button>
                </form>
                <form action={removeEntry} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="entryId" value={flag.entryId} />
                  <RemovalReason />
                  <button className={button} type="submit">
                    Remove this wave
                  </button>
                </form>
                <form action={suspendFromReport}>
                  <input type="hidden" name="flagId" value={flag.id} />
                  <button className={button} type="submit">
                    Suspend pending review
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
