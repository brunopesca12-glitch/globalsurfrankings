import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { auth } from "@/lib/auth";
import { eligibilityFor } from "@/lib/eligibility";
import { loadJudgeContext } from "@/lib/judge-context";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { activeBanMessage } from "@/lib/ban";
import { judgeHomeRedirect } from "@/lib/judge-home-redirect";
import { getLocale } from "@/lib/locale";

export async function generateMetadata(): Promise<Metadata> {
  return { title: copy(await getLocale()).judge };
}

export default async function JudgeHomePage() {
  const session = await auth();
  const locale = await getLocale();
  if (!session?.user) return redirectToSignIn(locale);
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { seats: true, athlete: { select: { id: true } } },
  });
  if (!user) return redirectToSignIn(locale);
  const t = copy(locale);
  // An expired ban (now > bannedUntil) is not a ban: activeBanMessage returns null.
  const banned = activeBanMessage(user, locale);
  if (banned) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="font-serif text-5xl">{banned}</h1>
      </div>
    );
  }
  if (user.suspendedAt) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="font-serif text-5xl">{t.suspended}</h1>
        <p className="mt-4 text-lg text-ink/80">{t.defense}</p>
        <Link href="/account/defense" className="mt-6 inline-block text-ocean">
          {t.writeDefense}
        </Link>
      </div>
    );
  }

  const ctx = await loadJudgeContext();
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

  if (!seat.college) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="font-serif text-5xl">{t.notJudging}</h1>
        <p className="mt-4 text-lg leading-relaxed text-ink/80">
          {user.role === "ADMIN" ? t.adminJudge : t.notJudgingBody}
        </p>
        <Link href="/lineup" className="mt-6 inline-block text-ocean">
          {t.lineupName}
        </Link>
      </div>
    );
  }

  redirect(judgeHomeRedirect(locale));
}
