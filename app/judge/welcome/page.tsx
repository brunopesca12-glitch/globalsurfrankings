import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { finishOnboarding } from "@/app/actions/judge-home";
import { auth } from "@/lib/auth";
import { eligibilityFor } from "@/lib/eligibility";
import { shownEdition, shownEvent } from "@/lib/edition-label";
import { ensureWeeklyQueue } from "@/lib/judge-queue";
import { loadJudgeContext } from "@/lib/judge-context";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { judgeHomeRedirect, judgeSectionRedirect } from "@/lib/judge-home-redirect";
import { getLocale } from "@/lib/locale";
import { timed, type PhaseLog } from "@/lib/phase-log";

export async function generateMetadata(): Promise<Metadata> {
  return { title: copy(await getLocale()).placeTheWave };
}

export default async function WelcomePage() {
  return timed("judge/welcome", (log) => renderWelcome(log));
}

async function renderWelcome(log: PhaseLog) {
  const session = await auth();
  const locale = await getLocale();
  log.mark("auth");
  if (!session?.user) return redirectToSignIn(locale);
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { seats: true, athlete: { select: { id: true } } },
  });
  log.mark("user");
  if (!user) return redirectToSignIn(locale);
  const ctx = await loadJudgeContext();
  log.mark("context");
  const athleteId = user.athlete?.id ?? null;
  const seat = eligibilityFor({
    role: user.role,
    hasAthlete: athleteId != null,
    seatedLegends: user.seats.some((row) => row.college === "LEGENDS"),
    seatedProfessionals: user.seats.some((row) => row.college === "PROFESSIONALS"),
    chamber: athleteId != null && ctx.chamberAthleteIds.has(athleteId),
    ranked: athleteId != null && ctx.enteredAthleteIds.has(athleteId),
    override: user.collegeOverride,
  });
  if (!seat.college) redirect("/judge");
  const queue = await ensureWeeklyQueue(session.user.id);
  log.mark("queue");
  const t = copy(locale);
  const destination = queue.destination
    ? `${t.judgingNow} ${shownEvent(queue.destination.event, locale)} · ${shownEdition(queue.destination.edition, locale)}.`
    : t.whenWaiting;

  return (
    <div className="mx-auto max-w-xl px-5 py-14">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">{t.listEyebrow}</p>
      <h1 className="mt-3 font-serif text-5xl leading-none">{t.compareTitle}</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink/80">
        {destination} {t.namesHiddenMonday}
      </p>
      <form action={finishOnboarding} className="mt-8">
        <input type="hidden" name="next" value={judgeHomeRedirect(locale)} />
        <button className="min-h-12 w-full bg-ocean px-4 py-3 text-paper" type="submit">
          {t.start}
        </button>
      </form>
      <form action={finishOnboarding} className="mt-3">
        <input type="hidden" name="next" value={judgeSectionRedirect(locale)} />
        <button className="min-h-12 w-full text-sm text-ink/60" type="submit">
          {t.skip}
        </button>
      </form>
    </div>
  );
}
