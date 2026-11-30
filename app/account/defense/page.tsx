import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DefenseForm } from "@/components/DefenseForm";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { shownSuspensionReason } from "@/lib/suspension";

export async function generateMetadata(): Promise<Metadata> {
  const session = await auth();
  const locale = await getLocale();
  const t = copy(locale);
  if (!session?.user) return { title: t.defensePageTitle };
  const [user, open] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.user.id }, select: { suspendedAt: true, bannedAt: true } }),
    prisma.conductCase.findFirst({
      where: { userId: session.user.id, status: { in: ["OPEN", "DEFENSE"] } },
      select: { id: true },
    }),
  ]);
  if (user?.bannedAt) return { title: t.closed };
  if (open) return { title: t.defensePageTitle };
  if (user?.suspendedAt) return { title: t.suspendedOnlyTitle };
  return { title: t.noOpenReview };
}

export default async function DefensePage() {
  const session = await auth();
  if (!session?.user) redirect("/sign-in?callbackUrl=/account/defense");
  const [user, open] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { suspendedAt: true, bannedAt: true, suspensionReason: true },
    }),
    prisma.conductCase.findFirst({
      where: { userId: session.user.id, status: { in: ["OPEN", "DEFENSE"] } },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const locale = await getLocale();
  const t = copy(locale);
  if (user?.bannedAt) redirect(locale === "pt" ? "/pt/account" : "/account");
  const suspendedOnly = !open && user?.suspendedAt;
  const reason = shownSuspensionReason(user?.suspensionReason, locale);
  return (
    <div className="mx-auto max-w-xl px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Review</p>
      <h1 className="mt-2 font-serif text-5xl">{open ? t.defensePageTitle : suspendedOnly ? t.suspendedOnlyTitle : t.noOpenReview}</h1>
      {open ? <p className="mt-4 text-ink/75">{t.defenseOpenBody}</p> : null}
      {reason ? <p className="mt-4 text-sm">{reason}</p> : null}
      {open ? (
        <>
          <p className="mt-4 text-sm text-ink/70">
            {open.defenseDueAt ? `Defense window closes ${open.defenseDueAt.toLocaleString("en-GB", { timeZone: "America/Sao_Paulo", dateStyle: "long", timeStyle: "short" })}.` : "The defense window has not started."}
            {open.defenseAt ? " Your defense is on file. You can replace it until the window closes." : ""}
          </p>
          <DefenseForm />
        </>
      ) : (
        <p className="mt-6 text-sm text-ink/70">
          {suspendedOnly ? t.noDefenseCase : t.noOpenReview}{" "}
          <Link href={suspendedOnly ? "/account" : "/profile"} className="text-ocean">
            {suspendedOnly ? t.yourData : "Back to your profile"}
          </Link>
        </p>
      )}
    </div>
  );
}
