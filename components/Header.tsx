import Link from "next/link";
import { LocaleHref, LocaleSwitch } from "@/components/LocaleSwitch";
import { hrefForLocale } from "@/lib/locale-path";
import { SignOutButton } from "@/components/SignOutButton";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { ensureWeeklyQueue, type JudgeSession } from "@/lib/judge-queue";
import { getLocale } from "@/lib/locale";
import { HEADER_LINKS } from "@/lib/public-site";

type HeaderViewer =
  | { signedIn: false }
  | { signedIn: true; role: "ADMIN" | "ATHLETE"; judge: JudgeSession | null };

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
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    // A cookie for a deleted account is not a session we can render.
    if (!user) return { signedIn: false };
    try {
      return { signedIn: true, role: user.role, judge: await ensureWeeklyQueue(userId) };
    } catch {
      return { signedIn: true, role: user.role, judge: null };
    }
  } catch {
    return {
      signedIn: true,
      role: session?.user?.role === "ADMIN" ? "ADMIN" : "ATHLETE",
      judge: null,
    };
  }
}

const NAV_KEY = {
  "/lineup": "lineup",
  "/videos": "videos",
  "/calendar": "calendar",
  "/ranking": "rankings",
  "/hashboards": "hashboards",
  "/about": "about",
  "/sponsors": "sponsors",
  "/surfers": "surfers",
  "/judges": "judges",
  "/faq": "faq",
} as const;

export async function Header() {
  const locale = await getLocale();
  const t = copy(locale);
  const viewer = await loadViewer();
  const go = (path: string) => hrefForLocale(path, locale);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
        <LocaleHref href="/" locale={locale} className="mr-auto flex items-baseline gap-2">
          <span className="font-serif text-2xl tracking-tight">GSR</span>
          <span className="hidden text-xs uppercase tracking-[0.22em] text-ink/60 sm:inline">Global Surf Rankings</span>
        </LocaleHref>
        <nav className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          {HEADER_LINKS.map((link) => (
            <LocaleHref key={link.href} href={link.href} locale={locale} className="text-ink/80 hover:text-ocean">
              {t[NAV_KEY[link.href]]}
            </LocaleHref>
          ))}
        </nav>
        <LocaleSwitch />
        <div className="flex items-center gap-3 text-sm">
          {viewer.signedIn ? (
            <>
              <LocaleHref href="/enter" locale={locale} className="hover:text-ocean">
                {t.enter}
              </LocaleHref>
              <Link href={go("/my-waves")} className="hover:text-ocean">
                {t.myWaves}
              </Link>
              {viewer.judge?.college ? (
                <Link href={go("/judge")} className="hover:text-ocean">
                  {t.judge}
                  {viewer.judge.pending > 0 ? ` (${viewer.judge.pending})` : ""}
                </Link>
              ) : null}
              <Link href={go("/profile")} className="hover:text-ocean">
                {t.profile}
              </Link>
              {viewer.role === "ADMIN" ? (
                <>
                  <Link href={go("/admin/judge")} className="hover:text-ocean">
                    {t.admin}
                  </Link>
                  <Link href={go("/admin/review")} className="hover:text-ocean">
                    {t.review}
                  </Link>
                </>
              ) : null}
              <SignOutButton label={t.signOut} callbackUrl={locale === "pt" ? "/pt" : "/"} />
            </>
          ) : (
            <>
              <LocaleHref href="/sign-in" locale={locale} className="hover:text-ocean">
                {t.signIn}
              </LocaleHref>
              <LocaleHref href="/sign-up" locale={locale} className="bg-ocean px-3 py-1.5 text-paper">
                {t.signUp}
              </LocaleHref>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
