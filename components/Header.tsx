import Link from "next/link";
import { cookies, headers } from "next/headers";
import { FirstVisitBanner } from "@/components/desktop/FirstVisitBanner";
import { Icon } from "@/components/icons";
import { LocaleHref } from "@/components/LocaleSwitch";
import { NavLink } from "@/components/NavLink";
import { SignOutButton } from "@/components/SignOutButton";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { judgingCreditsForUser } from "@/lib/entry-hold";
import { headerJudgeCount } from "@/lib/header-judge-count";
import { getLocale } from "@/lib/locale";
import { barePath, keepPtPath } from "@/lib/locale-path";
import { athletePagePath } from "@/lib/athlete-card";
import { FIRST_VISIT_COOKIE, firstVisitSeen } from "@/lib/first-visit";
import { weekScheduleShort } from "@/lib/week-close-copy";

type HeaderViewer =
  | { signedIn: false }
  | { signedIn: true; role: "ADMIN" | "ATHLETE"; pending: number; slug: string | null; userId: string };

async function readSession() {
  try {
    return await auth();
  } catch {
    return null;
  }
}

async function requestPath(): Promise<string> {
  try {
    return (await headers()).get("x-gsr-pathname") || "/";
  } catch {
    return "/";
  }
}

async function loadViewer(): Promise<HeaderViewer> {
  const session = await readSession();
  const userId = session?.user?.id;
  if (!userId) return { signedIn: false };

  try {
    const [user, pending, athlete] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { role: true } }),
      headerJudgeCount(userId).catch(() => 0),
      (async () => prisma.athlete.findUnique({ where: { userId }, select: { slug: true } }))().catch(() => null),
    ]);
    if (!user) return { signedIn: false };
    return { signedIn: true, role: user.role, pending, slug: athlete?.slug ?? null, userId };
  } catch {
    return {
      signedIn: true,
      role: session?.user?.role === "ADMIN" ? "ADMIN" : "ATHLETE",
      pending: 0,
      slug: null,
      userId,
    };
  }
}

const deskIdle = "text-[#59636a]";
const deskOn = "border-b-2 border-[#3f6b00] font-semibold text-[#0b0d0e]";
const barIdle = "text-[#59636a]";
const barOn = "font-semibold text-[#3f6b00]";

export async function Header() {
  const locale = await getLocale();
  const t = copy(locale);
  const viewer = await loadViewer();
  const pending = viewer.signedIn ? viewer.pending : 0;
  let credits = 0;
  if (viewer.signedIn) {
    try {
      credits = (await judgingCreditsForUser(prisma, viewer.userId)).available;
    } catch {
      credits = 0;
    }
  }
  const path = barePath(await requestPath());
  const home = path === "/";
  const profileHref = viewer.signedIn && viewer.slug ? athletePagePath(viewer.slug) : "/profile";
  const accountHref = viewer.signedIn ? profileHref : "/sign-in";
  const myWavesHref = keepPtPath("/my-waves", locale);
  const league = locale === "pt" ? "A liga" : "The league";
  const leaderboard = locale === "pt" ? "Ranking" : "Leaderboard";
  const judgeLabel = pending > 0 ? `${t.judge} (${pending})` : t.judge;
  const entryWord = credits === 1 ? (locale === "pt" ? "envio" : "entry") : locale === "pt" ? "envios" : "entries";
  const primaryLabel = locale === "pt" ? "Principal" : "Primary";

  const judgeHref = "/judge";
  const submitHref = viewer.signedIn ? keepPtPath("/enter", locale) : "/judge?intent=submit";
  const leagueHref = locale === "pt" ? "/pt/league" : "/league";
  const canJudge = !(viewer.signedIn && viewer.role === "ADMIN");
  const desk = [
    { href: locale === "pt" ? "/pt" : "/", label: leaderboard, show: true, match: "leaderboard" as const },
    { href: leagueHref, label: league, show: true, match: "about" as const },
    { href: "/judge", label: judgeLabel, show: canJudge, match: "judge" as const },
  ].filter((item) => item.show);
  let introSeen = false;
  if (home) {
    try {
      introSeen = firstVisitSeen((await cookies()).get(FIRST_VISIT_COOKIE)?.value);
    } catch {
      introSeen = false;
    }
  }

  return (
    <>
      {home ? <FirstVisitBanner locale={locale} seen={introSeen} /> : null}
      <header className="sticky top-0 z-40 h-[76px] border-b border-[#d9dde0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[76px] max-w-[1440px] items-center gap-x-3 px-4 md:gap-x-4 md:px-20">
          <LocaleHref href="/" className="inline-flex min-h-11 items-center">
            <span className="gsr-logo whitespace-nowrap font-serif text-[18px] leading-none tracking-wide md:text-[20px]" data-testid="header-brand">GLOBAL SURF RANKINGS</span>
          </LocaleHref>
          <nav className="hidden items-center gap-1 md:flex" aria-label={primaryLabel} data-testid="site-nav">
            {desk.filter((link) => link.match !== "judge").map((link) => (
              <NavLink
                key={link.href}
                href={link.href}
                match={link.match}
                className="inline-flex min-h-11 items-center px-2 text-[15px]"
                activeClassName={deskOn}
                idleClassName={deskIdle}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 md:gap-3">
            {canJudge ? (
              <Link
                href={judgeHref}
                data-testid="nav-judge"
                className="hidden h-11 items-center rounded-lg bg-[#c8ff3d] px-4 text-[15px] font-bold text-[#0b0d0e] md:inline-flex"
              >
                {judgeLabel}
              </Link>
            ) : null}
            <Link
              href={submitHref}
              data-testid="nav-submit"
              className="hidden h-11 items-center rounded-lg border border-[#0b0d0e] bg-white px-4 text-[15px] font-semibold text-[#0b0d0e] md:inline-flex"
            >
              {t.submitWave}
            </Link>
            <details className="relative">
              <summary
                aria-label={locale === "pt" ? "Conta" : "Account"}
                className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-full border border-[#d9dde0] bg-white [&::-webkit-details-marker]:hidden"
              >
                <Icon name="user" className="h-5 w-5" />
              </summary>
              <div className="absolute right-0 z-50 mt-2 w-56 rounded-[10px] border border-[#d9dde0] bg-white p-2 shadow-sm">
                {viewer.signedIn ? (
                  <>
                    <Link href={myWavesHref} data-testid="header-my-waves" className="flex min-h-11 items-center px-2 text-[15px]">
                      {t.myWaves}
                    </Link>
                    <Link href={keepPtPath("/enter", locale)} className="flex min-h-11 items-center px-2 text-[15px] md:hidden">
                      {t.submitWave}
                      {` · ${credits} ${entryWord}`}
                    </Link>
                    <LocaleHref href={profileHref} className="flex min-h-11 items-center px-2 text-[15px]">
                      {t.profile}
                    </LocaleHref>
                    {viewer.role === "ADMIN" ? (
                      <>
                        <Link href="/admin/judge" className="flex min-h-11 items-center px-2 text-[15px]">
                          {t.admin}
                        </Link>
                        <Link href="/admin/review" className="flex min-h-11 items-center px-2 text-[15px]">
                          {t.review}
                        </Link>
                      </>
                    ) : null}
                    <SignOutButton label={t.signOut} callbackUrl={locale === "pt" ? "/pt" : "/"} className="flex min-h-11 w-full items-center px-2 text-left text-[15px]" />
                  </>
                ) : (
                  <>
                    <Link href={judgeHref} className="flex min-h-11 items-center px-2 text-[15px] font-semibold md:hidden">
                      {t.judge}
                    </Link>
                    <Link href="/sign-in" className="flex min-h-11 items-center px-2 text-[15px]">
                      {t.signIn}
                    </Link>
                    <Link href="/sign-up" className="flex min-h-11 items-center px-2 text-[15px]">
                      {t.create}
                    </Link>
                  </>
                )}
              </div>
            </details>
          </div>
        </div>
        <p className="absolute h-px w-px overflow-hidden whitespace-nowrap" data-testid="header-week-schedule">
          {weekScheduleShort(locale)}
        </p>
      </header>
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#d9dde0] bg-white/95 backdrop-blur md:hidden"
        aria-label={primaryLabel}
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className={canJudge ? "grid grid-cols-4" : "grid grid-cols-3"}>
          {desk.slice(0, 3).map((link) => (
            <NavLink
              key={link.href}
              href={link.href}
              match={link.match}
              className="flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-center text-[11.5px]"
              activeClassName={barOn}
              idleClassName={barIdle}
            >
              {link.label}
            </NavLink>
          ))}
          <NavLink
            href={accountHref}
            match="account"
            className="flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-center text-[11.5px]"
            activeClassName={barOn}
            idleClassName={barIdle}
          >
            <Icon name="user" className="h-[22px] w-[22px]" />
            {locale === "pt" ? "Conta" : "Account"}
          </NavLink>
        </div>
      </nav>
    </>
  );
}
