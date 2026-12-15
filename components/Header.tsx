import Link from "next/link";
import { Icon } from "@/components/icons";
import { LocaleHref, LocaleSwitch } from "@/components/LocaleSwitch";
import { NavLink } from "@/components/NavLink";
import { SignOutButton } from "@/components/SignOutButton";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { headerJudgeCount } from "@/lib/header-judge-count";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { HEADER_LINKS } from "@/lib/public-site";
import { athletePagePath } from "@/lib/athlete-card";
import { weekScheduleShort } from "@/lib/week-close-copy";

type HeaderViewer =
  | { signedIn: false }
  | { signedIn: true; role: "ADMIN" | "ATHLETE"; pending: number; slug: string | null };

async function readSession() {
  try {
    return await auth();
  } catch {
    return null;
  }
}

async function loadViewer(): Promise<HeaderViewer> {
  const session = await readSession();
  const userId = session?.user?.id;
  if (!userId) return { signedIn: false };

  try {
    // Two independent reads, one round trip each, in parallel. No queue draw here.
    const [user, pending, athlete] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { role: true } }),
      headerJudgeCount(userId).catch(() => 0),
      (async () => prisma.athlete.findUnique({ where: { userId }, select: { slug: true } }))().catch(() => null),
    ]);
    if (!user) return { signedIn: false };
    return { signedIn: true, role: user.role, pending, slug: athlete?.slug ?? null };
  } catch {
    return {
      signedIn: true,
      role: session?.user?.role === "ADMIN" ? "ADMIN" : "ATHLETE",
      pending: 0,
      slug: null,
    };
  }
}

const NAV_KEY = {
  "/#rankings": "rankings",
  "/hashboards": "hashboards",
  "/judge": "judge",
  "/how-it-works": "howItWorks",
} as const;

const MATCH = {
  "/#rankings": "ranking",
  "/hashboards": "hashboards",
  "/judge": "judge",
  "/how-it-works": "about",
} as const;

function navLabel(href: (typeof HEADER_LINKS)[number]["href"], locale: "en" | "pt", pending: number) {
  const t = copy(locale);
  if (href === "/how-it-works") return locale === "en" ? "How it works" : t.howItWorks;
  const label = t[NAV_KEY[href]];
  return href === "/judge" && pending > 0 ? `${label} (${pending})` : label;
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
  // Profile = the public athlete page; without an athlete profile yet, /profile finishes it.
  const profileHref = viewer.signedIn && viewer.slug ? athletePagePath(viewer.slug) : "/profile";
  const accountHref = viewer.signedIn ? profileHref : "/sign-in";
  // Bruno 10/12 11:01–11:12 (ordem 12/12 B): green top menu on the right is My Waves · Submit Wave · Profile.
  // My Waves is the owner's own page again; Profile is the public athlete page (undoes the 09/12 unification).
  const myWavesHref = keepPtPath("/my-waves", locale);
  const accountLabel = locale === "en" ? "Account" : t.guardianAccountKicker;
  const logIn = locale === "en" ? "Log in" : t.signIn;
  const primaryLabel = locale === "pt" ? "Principal" : "Primary";

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#d9dde0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:gap-x-4 md:px-10 md:py-5">
          <LocaleHref href="/" className="inline-flex min-h-11 items-center">
            {/* Bruno 09/12 16:05–16:06 (lote item 6): the header spells the name out, EN and PT. */}
            <span className="gsr-logo whitespace-nowrap font-serif text-[20px] leading-none md:text-[22px]" data-testid="header-brand">Global Surf Rankings</span>
          </LocaleHref>
          <nav className="hidden items-center gap-1 md:flex" aria-label={primaryLabel}>
            {HEADER_LINKS.map((link) => (
              <NavLink
                key={link.href}
                href={link.href}
                match={MATCH[link.href]}
                className="inline-flex min-h-11 items-center gap-2 px-2 text-[15px]"
                activeClassName={deskOn}
                idleClassName={deskIdle}
              >
                <Icon
                  name={link.href === "/#rankings" ? "trophy" : link.href === "/hashboards" ? "waves" : link.href === "/judge" ? "scale" : "help"}
                  className="h-[17px] w-[17px]"
                />
                {navLabel(link.href, locale, pending)}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 md:gap-4">
            <div className="hidden md:block">
              <LocaleSwitch />
            </div>
            {viewer.signedIn ? (
              <>
                <Link href={myWavesHref} data-testid="header-my-waves" className="hidden min-h-11 items-center text-[15px] text-[#3f6b00] md:inline-flex">
                  {t.myWaves}
                </Link>
                <Link
                  href={keepPtPath("/enter", locale)}
                  className="hidden min-h-11 items-center rounded-lg bg-[#c8ff3d] px-4 text-[15px] font-bold text-[#0b0d0e] md:inline-flex"
                >
                  {t.submitWave}
                </Link>
              </>
            ) : (
              <>
                <LocaleHref href="/sign-in" className="inline-flex min-h-11 items-center rounded-lg border border-[#d9dde0] bg-white px-3.5 text-[14px] md:border-0 md:bg-transparent md:px-0 md:text-[15px]">
                  {logIn}
                </LocaleHref>
                <LocaleHref
                  href="/sign-up"
                  className="hidden min-h-11 items-center rounded-lg bg-[#c8ff3d] px-5 text-[15px] font-bold text-[#0b0d0e] md:inline-flex"
                >
                  {t.create}
                </LocaleHref>
              </>
            )}
            <details className="relative md:hidden">
              <summary
                aria-label="Menu"
                className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-lg border border-[#d9dde0] bg-white [&::-webkit-details-marker]:hidden"
              >
                <Icon name="menu" className="h-5 w-5" />
              </summary>
              <div className="absolute right-0 z-50 mt-2 w-56 rounded-[10px] border border-[#d9dde0] bg-white p-2 shadow-sm">
                <div className="px-2 py-2">
                  <LocaleSwitch />
                </div>
                <LocaleHref href="/how-it-works" className="flex min-h-11 items-center px-2 text-[15px]">
                  {navLabel("/how-it-works", locale, 0)}
                </LocaleHref>
                {viewer.signedIn ? (
                  <>
                    <Link href={myWavesHref} className="flex min-h-11 items-center px-2 text-[15px]">
                      {t.myWaves}
                    </Link>
                    <Link href={keepPtPath("/enter", locale)} className="flex min-h-11 items-center px-2 text-[15px]">
                      {t.submitWave}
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
                  <LocaleHref href="/sign-up" className="flex min-h-11 items-center px-2 text-[15px] font-semibold">
                    {t.create}
                  </LocaleHref>
                )}
              </div>
            </details>
            {viewer.signedIn ? (
              <div className="hidden items-center gap-3 text-sm md:flex">
                <LocaleHref href={profileHref} className="inline-flex min-h-11 items-center hover:text-[#3f6b00]">
                  {t.profile}
                </LocaleHref>
                {viewer.role === "ADMIN" ? (
                  <>
                    <Link href="/admin/judge" className="inline-flex min-h-11 items-center hover:text-[#3f6b00]">
                      {t.admin}
                    </Link>
                    <Link href="/admin/review" className="inline-flex min-h-11 items-center hover:text-[#3f6b00]">
                      {t.review}
                    </Link>
                  </>
                ) : null}
                <SignOutButton label={t.signOut} callbackUrl={locale === "pt" ? "/pt" : "/"} className="inline-flex min-h-11 items-center text-[#59636a]" />
              </div>
            ) : null}
          </div>
        </div>
        <p
          className="mx-auto max-w-[1320px] px-4 pb-2 text-[11px] md:truncate leading-tight text-[#59636a] md:px-10 md:text-[12px]"
          data-testid="header-week-schedule"
        >
          {weekScheduleShort(locale)}
        </p>
      </header>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[#d9dde0] bg-white/95 backdrop-blur md:hidden" aria-label={primaryLabel} style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="grid grid-cols-4">
          {HEADER_LINKS.filter((link) => link.href !== "/how-it-works").map((link) => (
            <NavLink
              key={link.href}
              href={link.href}
              match={MATCH[link.href]}
              className="flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-center text-[11.5px]"
              activeClassName={barOn}
              idleClassName={barIdle}
            >
              <Icon
                name={link.href === "/#rankings" ? "trophy" : link.href === "/hashboards" ? "waves" : "scale"}
                className="h-[22px] w-[22px]"
              />
              {navLabel(link.href, locale, pending)}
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
            {accountLabel}
          </NavLink>
        </div>
      </nav>
    </>
  );
}
