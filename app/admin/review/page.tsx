import type { Metadata } from "next";
import Link from "next/link";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { getLocale } from "@/lib/locale";
import { clearReview, dismissEthicsAlert, dismissFlag, reEnvelopeNextBatch, removeEntry, suspendFromReport } from "@/app/actions/review";
import { RecomputeHashesButton } from "@/components/RecomputeHashesButton";
import { ReviewActionForm } from "@/components/ReviewActionForm";
import { ReviewWavePlayer } from "@/components/ReviewWavePlayer";
import { SUSPENDED_NOTICE } from "@/lib/notices";
import { auth } from "@/lib/auth";
import { adminSignedInWithPasskey } from "@/lib/admin-passkey";
import { prisma } from "@/lib/db";
import { REVIEW_QUEUE_ORDER } from "@/lib/review-queue";
import { submissionStatus } from "@/lib/submission-check";
import { dateMissingFlag, isDateMissingNote } from "@/lib/footage";
import { waveVisionFromEnv } from "@/lib/vision";
import { countMissingWaveHashes } from "@/lib/recompute-hashes";
import { countEnvelopesNeedingRefresh } from "@/lib/re-envelope";

export const metadata: Metadata = { title: "Review waves" };

/** Route segment config: clearing a held wave renders its envelope after the response (lib/envelope-job.ts). */
export const maxDuration = 300;

export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string; updated?: string; missing?: string }>;
}) {
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user) return redirectToSignIn(locale);
  if (!adminSignedInWithPasskey(session)) {
    return (
      <div className="mx-auto max-w-xl px-5 py-12">
        <h1 className="font-serif text-5xl">Desk only</h1>
        <p className="mt-4">This account does not review waves.</p>
      </div>
    );
  }

  const query = await searchParams;
  const vision = waveVisionFromEnv(process.env);
  const [pending, flags, ethics, missingHashes, staleEnvelopes] = await Promise.all([
    prisma.entry.findMany({
      where: { reviewStatus: "PENDING_REVIEW" },
      include: {
        athlete: true,
        theme: true,
        keyframes: { select: { id: true, position: true }, orderBy: { position: "asc" } },
      },
      orderBy: REVIEW_QUEUE_ORDER,
      take: 50,
    }),
    prisma.publicationFlag.findMany({
      where: { resolvedAt: null },
      include: { user: true, entry: { include: { athlete: true, theme: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.entry.findMany({
      where: { ethicsAlert: true },
      include: { athlete: true, theme: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    countMissingWaveHashes(),
    countEnvelopesNeedingRefresh().catch(() => 0),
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
        A duplicate file is refused at entry. A clear miss on the title goes to review. What lands here was unsure, or
        someone reported that the wave is not from the current season. There is no automatic check of social networks.
      </p>
      <p className="mt-3 text-sm text-ink/70">
        {vision
          ? `Automatic title check uses ${vision.name}${vision.model ? ` (${vision.model})` : ""}.`
          : "Automatic title check is off. A direct key is used first. Otherwise the Vercel AI Gateway is used when AI_GATEWAY_API_KEY or the Vercel login token is present. Until then, new waves are marked pending review."}
      </p>
      {query.saved === "cleared" ? <p className="mt-4 text-sm text-ocean">Wave marked checked.</p> : null}
      {query.saved === "envelopes" ? (
        <p className="mt-4 text-sm text-ocean">
          Re-rendered {query.updated ?? "0"} envelope{query.updated === "1" ? "" : "s"} from the original wave.{" "}
          {query.missing === "0" ? "Every stored envelope now uses the current back cover." : `${query.missing ?? "Some"} still waiting.`}
        </p>
      ) : null}
      {query.saved === "hashes" ? (
        <p className="mt-4 text-sm text-ocean">
          Recomputed fingerprints for {query.updated ?? "0"} wave{query.updated === "1" ? "" : "s"}.{" "}
          {query.missing === "0" ? "None are missing now." : `${query.missing ?? "Some"} still missing.`}
        </p>
      ) : null}
      {query.saved === "flag" ? <p className="mt-4 text-sm text-ocean">Report closed.</p> : null}
      {query.saved === "ethics" ? <p className="mt-4 text-sm text-ocean">Ethics alert closed.</p> : null}
      {query.saved === "removed" ? <p className="mt-4 text-sm text-ocean">Wave removed.</p> : null}
      {query.saved === "suspended" ? (
        <p className="mt-4 text-sm text-ocean">{SUSPENDED_NOTICE}</p>
      ) : null}
      {query.error === "placed" ? (
        <p className="mt-4 text-sm text-stamp">That wave already has a place, so it was left on the board.</p>
      ) : null}
      {query.error === "missing" ? <p className="mt-4 text-sm text-stamp">That wave is not on the site.</p> : null}
      {query.error === "hashes" ? (
        <p className="mt-4 text-sm text-stamp">Hashes could not be recomputed from the stored file. The wave stays in review.</p>
      ) : null}
      {query.error === "blob" ? (
        <p className="mt-4 text-sm text-stamp">The stored file could not be deleted, so the wave was left in place.</p>
      ) : null}
      {query.error === "envelopes" ? (
        <p className="mt-4 text-sm text-stamp">The next envelopes could not be re-rendered. The waves stay as they are.</p>
      ) : null}
      {query.error === "failed" ? (
        <p className="mt-4 text-sm text-stamp">That review action did not finish. The queue was left unchanged.</p>
      ) : null}

      {staleEnvelopes > 0 ? (
        <section className="mt-10" data-testid="stale-envelopes">
          <h2 className="font-serif text-3xl">Envelope back covers</h2>
          <p className="mt-2 text-sm text-ink/70">
            {staleEnvelopes === 1
              ? "1 envelope still uses the previous back cover."
              : `${staleEnvelopes} envelopes still use the previous back cover.`}{" "}
            Re-render the next five from each wave&apos;s original upload. The picture is never mirrored, and the wave stays whole.
          </p>
          <div className="mt-4">
            <ReviewActionForm action={reEnvelopeNextBatch} idle="Re-render next envelopes" pendingLabel="Working…" />
          </div>
          <p className="mt-2 text-xs text-ink/55">
            POST /api/admin/re-envelope with an admin session or Authorization Bearer CRON_SECRET, body limit 5.
          </p>
        </section>
      ) : null}

      {missingHashes > 0 ? (
        <section className="mt-10" data-testid="missing-hashes">
          <h2 className="font-serif text-3xl">Missing fingerprints</h2>
          <p className="mt-2 text-sm text-ink/70">
            {missingHashes === 1
              ? "1 wave has no stored file fingerprint."
              : `${missingHashes} waves have no stored file fingerprint.`}{" "}
            Recompute from the stored file. A wave whose file was already deleted stays on this count.
          </p>
          <RecomputeHashesButton missing={missingHashes} />
        </section>
      ) : null}

      <section className="mt-10">
        <h2 className="font-serif text-3xl">Waiting for a person</h2>
        {pending.length === 0 ? <p className="mt-3 text-sm text-ink/60">Nothing is waiting.</p> : null}
        <ul className="mt-4 space-y-3">
          {pending.map((entry) => {
            const status = submissionStatus(entry);
            return (
              <li key={entry.id} className="border border-line bg-white px-4 py-4">
                <p>
                  <Link href={`/waves/${entry.id}`} className="text-ocean">
                    {entry.theme.name}
                  </Link>
                  <span className="text-ink/50"> · {entry.athlete.displayName}</span>
                </p>
                <p className="mt-1 text-sm text-ink/70">{status.note}</p>
                {isDateMissingNote(entry.metadataNote) ? (
                  <p className="mt-1 text-sm text-ink" data-testid="date-missing-flag">
                    {dateMissingFlag(locale)}
                  </p>
                ) : entry.metadataNote ? (
                  <p className="mt-1 text-sm text-ink/70">{entry.metadataNote}</p>
                ) : null}
                {entry.capturedAt ? (
                  <p className="mt-1 text-xs text-ink/55">Capture date {entry.capturedAt.toISOString().slice(0, 10)}. Location is not kept on the public file.</p>
                ) : null}
                <ReviewWavePlayer
                  entryId={entry.id}
                  videoUrl={entry.videoUrl}
                  title={`${entry.athlete.displayName} · ${entry.theme.name}`}
                />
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
                  <ReviewActionForm action={clearReview} idle="Mark checked" hidden={{ entryId: entry.id }} />
                  <ReviewActionForm action={removeEntry} idle="Remove this wave" hidden={{ entryId: entry.id }} />
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Ethics alerts</h2>
        <p className="mt-2 text-sm text-ink/70">
          A file with no capture date enters judging with an ethics alert, on the athlete&apos;s current-season attestation. A capture date outside the season window is refused at upload. Reports that a wave was already published also land here. These waves stay in judging.
        </p>
        {ethics.length === 0 ? <p className="mt-3 text-sm text-ink/60">No ethics alerts.</p> : null}
        <ul className="mt-4 space-y-3">
          {ethics.map((entry) => (
            <li key={entry.id} className="border border-line bg-white px-4 py-4">
              <p>
                <Link href={`/waves/${entry.id}`} className="text-ocean">
                  {entry.theme.name}
                </Link>
                <span className="text-ink/50"> · {entry.athlete.displayName}</span>
              </p>
              {isDateMissingNote(entry.metadataNote) ? (
                <p className="mt-1 text-sm text-ink" data-testid="date-missing-flag">
                  {dateMissingFlag(locale)}
                </p>
              ) : null}
              {entry.ethicsNote ? <p className="mt-1 text-sm text-ink/70">{entry.ethicsNote}</p> : null}
              <ReviewWavePlayer
                entryId={entry.id}
                videoUrl={entry.videoUrl}
                title={`${entry.athlete.displayName} · ${entry.theme.name}`}
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <ReviewActionForm action={dismissEthicsAlert} idle="Close ethics alert" hidden={{ entryId: entry.id }} />
                <ReviewActionForm action={removeEntry} idle="Remove this wave" hidden={{ entryId: entry.id }} />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Already posted</h2>
        <p className="mt-2 text-sm text-ink/70">
          A report is not proof. Suspending the surfer is preventive. A one-year ban is a later decision with a written reason, after notice and a defense. A published place stays, except when proven fraud voids that wave and its points.
        </p>
        {flags.length === 0 ? <p className="mt-3 text-sm text-ink/60">No open reports.</p> : null}
        <ul className="mt-4 space-y-3">
          {flags.map((flag) => (
            <li key={flag.id} className="border border-line bg-white px-4 py-4">
              <p>
                <Link href={`/waves/${flag.entryId}`} className="text-ocean">
                  {flag.entry.theme.name}
                </Link>
                <span className="text-ink/50"> · {flag.entry.athlete.displayName}</span>
              </p>
              <p className="mt-1 text-sm text-ink/70">
                {flag.user.name}
                {flag.note ? ` — ${flag.note}` : ""}
              </p>
              <ReviewWavePlayer
                entryId={flag.entryId}
                videoUrl={flag.entry.videoUrl}
                title={`${flag.entry.athlete.displayName} · ${flag.entry.theme.name}`}
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <ReviewActionForm action={dismissFlag} idle="Close report" hidden={{ flagId: flag.id }} />
                <ReviewActionForm action={removeEntry} idle="Remove this wave" hidden={{ entryId: flag.entryId }} />
                <ReviewActionForm action={suspendFromReport} idle="Suspend pending review" hidden={{ flagId: flag.id }} />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
