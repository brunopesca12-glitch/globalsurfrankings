import type { Metadata } from "next";
import Link from "next/link";
import { redirectToSignIn, redirectKeepingLocale } from "@/lib/sign-in-redirect";
import { keepPtPath } from "@/lib/locale-path";
import { resendGuardianLink } from "@/app/actions/guardian";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = { title: "Waiting for your guardian", robots: { index: false, follow: false } };

export default async function GuardianWaitingPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; held?: string }>;
}) {
  const query = await searchParams;
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user) return redirectToSignIn(locale, "/guardian");
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountStatus: true, name: true, guardian: { select: { email: true } } },
  });
  if (!user) return redirectToSignIn(locale);
  if (user.accountStatus !== "PENDING_GUARDIAN") redirectKeepingLocale("/profile", locale);
  const t = copy(locale);
  const body = t.guardianWaitingBody
    .replace("{name}", user.name)
    .replace("{email}", user.guardian?.email ?? t.guardianYourGuardian);

  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">{t.guardianAccountKicker}</p>
      <h1 className="mt-2 font-serif text-5xl">{t.guardianWaitingTitle}</h1>
      <p className="mt-4 leading-relaxed text-ink/80">{body}</p>
      {query.sent === "1" ? <p className="mt-4 text-sm text-ocean">{t.guardianWaitingSent}</p> : null}
      {query.held === "1" ? <p className="mt-4 text-sm text-ocean">{t.guardianWaitingHeld}</p> : null}
      <form action={resendGuardianLink} className="mt-6">
        <button className="border border-ocean px-4 py-2 text-ocean" type="submit">
          {t.guardianWaitingResend}
        </button>
      </form>
      <p className="mt-6 text-sm">
        <Link href={keepPtPath("/profile", locale)} className="text-ocean">
          {t.guardianWaitingCheck}
        </Link>
      </p>
    </div>
  );
}
