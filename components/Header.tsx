import Link from "next/link";
import { LocaleHref, LocaleSwitch } from "@/components/LocaleSwitch";
import { SignOutButton } from "@/components/SignOutButton";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { ensureWeeklyQueue, type JudgeSession } from "@/lib/judge-queue";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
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
  "/ranking": "rankings",
  "/lineup": "submissions",
  "/judge": "judge",
  "/about": "howItWorks",
} as const;

export async function Header() {
  const locale = await getLocale();
  const t = copy(locale);
  const viewer = await loadViewer();

  const pending = viewer.signedIn && viewer.judge?.college ? viewer.judge.pending : 0;
  const itemLabel = (href: (typeof HEADER_LINKS)[number]["href"]) => {
    const label = t[NAV_KEY[href]];
    return href === "/judge" && pending > 0 ? `${label} (${pending})` : label;
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-paper">
        <div className="mx-auto flex max-w-6xl flex-nowrap items-center gap-x-4 px-4 py-3 md:gap-x-6 md:px-5 md:py-4">
          <LocaleHref href="/" className="mr-auto flex shrink-0 items-baseline gap-2">
            <span className="font-serif text-2xl tracking-tight">GSR</span>
            <span className="hidden text-xs uppercase tracking-[0.22em] text-ink/60 lg:inline">Global Surf Rankings</span>
          </LocaleHref>
          <nav className="hidden items-center gap-x-4 text-sm md:flex" aria-label="Primary">
            {viewer.signedIn ? (
              <Link
                href={keepPtPath("/enter", locale)}
                className="inline-flex min-h-11 items-center bg-ocean px-3 text-paper"
              >
                {t.submitWave}
              </Link>
            ) : null}
            {HEADER_LINKS.map((link) => (
              <LocaleHref key={link.href} href={link.href} className="text-ink/80 hover:text-ocean">
                {itemLabel(link.href)}
              </LocaleHref>
            ))}
          </nav>
          <LocaleSwitch />
          <div className="flex shrink-0 items-center gap-3 text-sm">
            {viewer.signedIn ? (
              <>
                <LocaleHref href="/profile" className="hover:text-ocean">
                  {t.profile}
                </LocaleHref>
                {viewer.role === "ADMIN" ? (
                  <>
                    <Link href="/admin/judge" className="hover:text-ocean">
                      {t.admin}
                    </Link>
                    <Link href="/admin/review" className="hover:text-ocean">
                      {t.review}
                    </Link>
                  </>
                ) : null}
                <SignOutButton label={t.signOut} callbackUrl={locale === "pt" ? "/pt" : "/"} />
              </>
            ) : (
              <>
                <LocaleHref href="/sign-in" className="hover:text-ocean">
                  {t.signIn}
                </LocaleHref>
                <LocaleHref href="/sign-up" className="bg-ocean px-3 py-1.5 text-paper">
                  {t.create}
                </LocaleHref>
              </>
            )}
          </div>
        </div>
      </header>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper md:hidden" aria-label="Primary">
        <div className={`grid ${viewer.signedIn ? "grid-cols-5" : "grid-cols-4"}`}>
          {viewer.signedIn ? (
            <Link
              href={keepPtPath("/enter", locale)}
              className="flex min-h-11 items-center justify-center bg-ocean px-1 text-center text-xs leading-tight text-paper"
            >
              {t.submitWave}
            </Link>
          ) : null}
          {HEADER_LINKS.map((link) => (
            <LocaleHref key={link.href} href={link.href} className="flex min-h-11 items-center justify-center px-1 text-center text-xs text-ink/80">
              {itemLabel(link.href)}
            </LocaleHref>
          ))}
        </div>
      </nav>
    </>
  );
}
