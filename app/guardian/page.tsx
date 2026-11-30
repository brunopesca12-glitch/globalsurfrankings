import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { resendGuardianLink } from "@/app/actions/guardian";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { refuseClosedGuardian, guardianPageMetadata } from "@/lib/guardian-gate";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export async function generateMetadata(): Promise<Metadata> {
  return guardianPageMetadata({ locale: "en", title: "Waiting for your guardian" });
}

export default async function GuardianWaitingPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string }>;
}) {
  refuseClosedGuardian();
  const query = await searchParams;
  const session = await auth();
  if (!session?.user) redirect("/sign-in?callbackUrl=/guardian");
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountStatus: true, name: true, guardian: { select: { email: true } } },
  });
  if (!user) redirect("/sign-in");
  if (user.accountStatus !== "PENDING_GUARDIAN") redirect("/profile");
  const t = copy(await getLocale());
  const body = t.guardianWaitingBody
    .replace("{name}", user.name)
    .replace("{email}", user.guardian?.email ?? t.guardianYourGuardian);

  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">{t.guardianAccountKicker}</p>
      <h1 className="mt-2 font-serif text-5xl">{t.guardianWaitingTitle}</h1>
      <p className="mt-4 leading-relaxed text-ink/80">{body}</p>
      {query.sent === "1" ? <p className="mt-4 text-sm text-ocean">{t.guardianWaitingSent}</p> : null}
      <form action={resendGuardianLink} className="mt-6">
        <button className="border border-ocean px-4 py-2 text-ocean" type="submit">
          {t.guardianWaitingResend}
        </button>
      </form>
      <p className="mt-6 text-sm">
        <Link href="/profile" className="text-ocean">
          {t.guardianWaitingCheck}
        </Link>
      </p>
    </div>
  );
}
