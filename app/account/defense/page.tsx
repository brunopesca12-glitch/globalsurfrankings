import type { Metadata } from "next";
import Link from "next/link";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { DefenseForm } from "@/components/DefenseForm";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { activeBanMessage, isBanActive } from "@/lib/ban";

export async function generateMetadata(): Promise<Metadata> {
  return { title: copy(await getLocale()).writeDefense };
}

export default async function DefensePage() {
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user) return redirectToSignIn(locale, "/account/defense");
  const [user, open] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { suspendedAt: true, bannedAt: true, bannedUntil: true, suspensionReason: true },
    }),
    prisma.conductCase.findFirst({
      where: { userId: session.user.id, status: { in: ["OPEN", "DEFENSE"] } },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const t = copy(locale);
  const banned = user && isBanActive(user) ? activeBanMessage(user, locale) : null;
  if (banned) {
    return (
      <div className="mx-auto max-w-xl px-5 py-12">
        <h1 className="font-serif text-5xl">{banned}</h1>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">{t.review}</p>
      <h1 className="mt-2 font-serif text-5xl">{t.writeDefense}</h1>
      <p className="mt-4 text-ink/75">
        A report is not a finding. Suspension is preventive. A published ranking is not changed here. A one-year ban,
        if one is made, is a separate recorded decision after this window.
      </p>
      {user?.suspensionReason ? <p className="mt-4 text-sm">{user.suspensionReason}</p> : null}
      {open ? (
        <>
          <p className="mt-4 text-sm text-ink/70">
            Defense window closes {open.defenseDueAt.toISOString().slice(0, 10)}.
            {open.defenseAt ? " Your defense is on file. You can replace it until the window closes." : ""}
          </p>
          <DefenseForm />
        </>
      ) : (
        <p className="mt-6 text-sm text-ink/70">
          There is no open review. <Link href={keepPtPath("/profile", locale)} className="text-ocean">Back to your profile</Link>
        </p>
      )}
    </div>
  );
}
