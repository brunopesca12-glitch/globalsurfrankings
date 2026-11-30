import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DefenseForm } from "@/components/DefenseForm";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = { title: "Defense" };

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
  if (user?.bannedAt) {
    return (
      <div className="mx-auto max-w-xl px-5 py-12">
        <h1 className="font-serif text-5xl">This account is closed.</h1>
      </div>
    );
  }

  const t = copy(await getLocale());
  const suspendedOnly = !open && user?.suspendedAt;
  return (
    <div className="mx-auto max-w-xl px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Review</p>
      <h1 className="mt-2 font-serif text-5xl">{open ? t.defensePageTitle : suspendedOnly ? t.suspendedOnlyTitle : t.noOpenReview}</h1>
      {open ? (
        <p className="mt-4 text-ink/75">
          A report is not a finding. Suspension is preventive. A published ranking is not changed here. A permanent ban,
          if one is made, is a separate recorded decision after this window.
        </p>
      ) : null}
      {user?.suspensionReason ? <p className="mt-4 text-sm">{user.suspensionReason}</p> : null}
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
