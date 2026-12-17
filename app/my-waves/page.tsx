import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { WavesPanel } from "@/components/owner/WavesPanel";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getAthleteByUser } from "@/lib/data";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { athletePagePath } from "@/lib/athlete-card";
import { envelopeNeeded, scheduleEnvelope } from "@/lib/envelope-job";
import { judgeHomeRedirect } from "@/lib/judge-home-redirect";
import { signupWelcome } from "@/lib/judging-credits";
import { SIGNUP_WELCOME } from "@/lib/login-destination";

export const metadata: Metadata = { title: "My waves" };

/** Route segment config (not vercel.json): room for a retried envelope render after the response (lib/envelope-job.ts). */
export const maxDuration = 300;

/** At most this many retried renders start from one My Waves visit. */
export const ENVELOPE_RETRIES_PER_VISIT = 2;

/**
 * My Waves (Bruno 10/12 11:01–11:12, ordem 12/12 parte B): the surfer's own page again, no longer a redirect to
 * /athlete/<slug> (that was the 09/12 10:25 unification). Each wave shows enveloped, with its status, and download as soon as the envelope exists.
 * Profile is the public athlete page, linked from here.
 */
export default async function MyEntriesPage(props: {
  searchParams?: Promise<{ welcome?: string | string[] }>;
}) {
  const locale = await getLocale();
  const query = props.searchParams ? await props.searchParams : {};
  const welcomeFlag = Array.isArray(query.welcome) ? query.welcome[0] : query.welcome;
  const welcome = welcomeFlag === SIGNUP_WELCOME ? signupWelcome(locale) : null;
  const session = await auth();
  if (!session?.user) return redirectToSignIn(locale);
  const account = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountStatus: true },
  });
  if (!account) return redirectToSignIn(locale);
  if (account.accountStatus === "PENDING_GUARDIAN") redirect(keepPtPath("/guardian", locale));
  const athlete = await getAthleteByUser(session.user.id);
  if (!athlete) redirect(keepPtPath("/profile", locale));

  const media = await prisma.entryMedia.findMany({
    where: { entryId: { in: athlete.entries.map((entry) => entry.id) } },
    select: { entryId: true, envelopedPath: true },
  });
  const envelopes = new Map(media.map((row) => [row.entryId, row.envelopedPath] as const));
  // Retry (Bruno 12/12 16:15): a cleared wave with no envelope and no live render gets one now, after the response.
  const now = Date.now();
  const cleared = new Set(athlete.entries.filter((entry) => entry.reviewStatus === "CLEAR").map((entry) => entry.id));
  media
    .filter((row) => cleared.has(row.entryId) && envelopeNeeded(row.envelopedPath, now))
    .slice(0, ENVELOPE_RETRIES_PER_VISIT)
    .forEach((row) => scheduleEnvelope(row.entryId));

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 md:px-10 md:pb-16" data-testid="my-waves-page">
      {welcome ? (
        <div className="mb-6 border border-line bg-white px-4 py-4" data-testid="signup-welcome" role="status">
          <p className="text-base leading-relaxed">{welcome.body}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href={keepPtPath("/enter", locale)} className="inline-flex min-h-11 items-center bg-ocean px-4 text-paper">
              {welcome.submit}
            </Link>
            <Link href={judgeHomeRedirect(locale)} className="inline-flex min-h-11 items-center border border-ocean px-4 text-ocean">
              {welcome.judge}
            </Link>
          </div>
        </div>
      ) : null}
      <WavesPanel locale={locale} session={{ user: { id: session.user.id, role: session.user.role } }} athlete={athlete} envelopes={envelopes} />
      {/* GD-86 item 1 (Bruno 13/12 11:00): My Waves shows the link to /verify, to check the vote receipt. */}
      <p className="mt-8 text-sm">
        <Link href={keepPtPath("/verify", locale)} className="text-ocean" data-testid="my-waves-verify-link">
          {locale === "pt" ? "Conferir o recibo do voto" : "Check the vote receipt"}
        </Link>
      </p>
      <p className="mt-8 text-sm">
        <Link href={keepPtPath(athletePagePath(athlete.slug), locale)} className="text-ocean" data-testid="my-waves-profile-link">
          {locale === "pt" ? "Ver meu perfil público" : "See my public profile"}
        </Link>
      </p>
    </div>
  );
}
