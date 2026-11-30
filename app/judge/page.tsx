import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { JudgeFeed } from "@/components/DuelStage";
import { currentEye } from "@/app/actions/feed";
import { auth } from "@/lib/auth";
import { eligibilityFor } from "@/lib/eligibility";
import { loadJudgeCard } from "@/lib/feed";
import { verdictQuorum } from "@/lib/receipt";
import { loadJudgeContext } from "@/lib/judge-context";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { hrefForLocale } from "@/lib/locale-path";
import { judgeAccessSecret } from "@/lib/judge-access-policy";
import { judgeFeedHeld } from "@/lib/minor-hold";

export const metadata: Metadata = { title: "Judge" };

export default async function JudgeHomePage() {
  const session = await auth();
  if (!session?.user) redirect("/sign-in");
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { seats: true, athlete: { select: { id: true } } },
  });
  if (!user) redirect("/sign-in");
  const locale = await getLocale();
  const t = copy(locale);
  if (user.bannedAt) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="font-serif text-5xl">{t.closed}</h1>
      </div>
    );
  }
  if (user.suspendedAt) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="font-serif text-5xl">{t.suspended}</h1>
        <p className="mt-4 text-lg text-ink/80">{t.defense}</p>
        <a href="/account/defense" className="mt-6 inline-block text-ocean">
          {t.writeDefense}
        </a>
      </div>
    );
  }

  const ctx = await loadJudgeContext();
  const athleteId = user.athlete?.id ?? null;
  const seat = eligibilityFor({
    role: user.role,
    hasAthlete: athleteId != null,
    seatedChamber: user.seats.some((row) => row.college === "CHAMBER"),
    seatedRanked: user.seats.some((row) => row.college === "RANKED"),
    upper: athleteId != null && ctx.upperAthleteIds.has(athleteId),
    enteredThisSeason: athleteId != null && ctx.enteredAthleteIds.has(athleteId),
    override: user.collegeOverride,
  });

  if (!seat.college) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="font-serif text-5xl">{t.notJudging}</h1>
        <p className="mt-4 text-lg leading-relaxed text-ink/80">
          {user.role === "ADMIN" ? t.adminJudge : t.notJudgingBody}
        </p>
        <Link href={hrefForLocale("/lineup", locale)} className="mt-6 inline-block text-ocean">
          {t.lineup}
        </Link>
      </div>
    );
  }

  const [card, eye] = await Promise.all([loadJudgeCard(session.user.id), currentEye()]);
  const videoHeld = judgeAccessSecret() === null && (await judgeFeedHeld(card));

  return <JudgeFeed initial={card} eye={eye} quorum={verdictQuorum()} locale={locale} videoHeld={videoHeld} />;
}
