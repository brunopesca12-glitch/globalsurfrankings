import Link from "next/link";
import { headers } from "next/headers";
import { Icon } from "@/components/icons";
import { LocaleHref, LocaleSwitch } from "@/components/LocaleSwitch";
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
  const home = barePath(await requestPath()) === "/";
  const showJudge = viewer.signedIn || !home;
  const profileHref = viewer.signedIn && viewer.slug ? athletePagePath(viewer.slug) : "/profile";
  const accountHref = viewer.signedIn ? profileHref : "/sign-in";
  const myWavesHref = keepPtPath("/my-waves", locale);
  const enterHref = keepPtPath("/enter", locale);
  const league = locale === "pt" ? "A liga" : "The league";
  const judgeLabel = pending > 0 ? `${t.judge} (${pending})` : t.judge;
  const entryWord = credits === 1 ? (locale === "pt" ? "envio" : "entry") : locale === "pt" ? "envios" : "entries";
  const submitLabel = `${t.submitWave} · ${credits} ${entryWord}`;
  const primaryLabel = locale === "pt" ? "Principal" : "Primary";

  const desk = [
    { href: "/judge", label: judgeLabel, show: showJudge, match: "judge" as const },
    { href: "/ranking", label: t.rankings, show: true, match: "ranking" as const },
    { href: "/league", label: league, show: true, match: "about" as const },
  ].filter((item) => item.show);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#d9dde0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:gap-x-4 md:px-10 md:py-5">
          <LocaleHref href="/" className="inline-flex min-h-11 items-center">
            <span className="gsr-logo whitespace-nowrap font-serif text-[20px] leading-none tracking-wide md:text-[22px]" data-testid="header-brand">GLOBAL SURF RANKINGS</span>
          </LocaleHref>
          <nav className="hidden items-center gap-1 md:flex" aria-label={primaryLabel}>
            {desk.map((link) => (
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
          <div className="ml-auto flex items-center gap-2 md:gap-4">
            <div className="hidden md:block">
              <LocaleSwitch />
            </div>
            {viewer.signedIn ? (
              <Link
                href={keepPtPath("/enter", locale)}
                className="hidden min-h-11 items-center rounded-lg bg-[#c8ff3d] px-4 text-[15px] font-bold text-[#0b0d0e] md:inline-flex"
              >
                {submitLabel}
              </Link>
            ) : null}
            <details className="relative">
              <summary
                aria-label={locale === "pt" ? "Conta" : "Account"}
                className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-full border border-[#d9dde0] bg-white [&::-webkit-details-marker]:hidden"
              >
                <Icon name="user" className="h-5 w-5" />
              </summary>
              <div className="absolute right-0 z-50 mt-2 w-56 rounded-[10px] border border-[#d9dde0] bg-white p-2 shadow-sm">
                <div className="px-2 py-2 md:hidden">
                  <LocaleSwitch />
                </div>
                {viewer.signedIn ? (
                  <>
                    <Link href={myWavesHref} data-testid="header-my-waves" className="flex min-h-11 items-center px-2 text-[15px]">
                      {t.myWaves}
                    </Link>
                    <Link href={enterHref} className="flex min-h-11 items-center px-2 text-[15px] md:hidden">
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
                ) : showJudge ? (
                  <LocaleHref href="/judge" className="flex min-h-11 items-center px-2 text-[15px] font-semibold">
                    {t.judge}
                  </LocaleHref>
                ) : null}
              </div>
            </details>
          </div>
        </div>
        <p className="mx-auto max-w-[1320px] px-4 pb-2 text-[11px] leading-tight text-[#59636a] md:truncate md:px-10 md:text-[12px]" data-testid="header-week-schedule">
          {weekScheduleShort(locale)}
        </p>
      </header>
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#d9dde0] bg-white/95 backdrop-blur md:hidden"
        aria-label={primaryLabel}
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="grid grid-cols-4">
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
