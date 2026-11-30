import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PrivacyRequestForm } from "@/components/PrivacyRequestForm";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const session = await auth();
  if (!session?.user) redirect("/sign-in?callbackUrl=/account");
  const locale = await getLocale();
  const t = copy(locale);
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { bannedAt: true, banReason: true },
  });
  const decision = user?.bannedAt
    ? await prisma.conductCase.findFirst({
        where: { userId: session.user.id, decision: "BAN" },
        orderBy: { decidedAt: "desc" },
        select: { decisionReason: true },
      })
    : null;
  return (
    <div className="mx-auto max-w-xl px-5 py-12">
      <h1 className="font-serif text-5xl">{t.yourData}</h1>
      {user?.bannedAt ? (
        <p className="mt-4 text-sm">
          {t.banOnAccount} {decision?.decisionReason || user.banReason}
        </p>
      ) : null}
      <p className="mt-2 text-sm text-ink/70">{t.yourDataBody}</p>
      <PrivacyRequestForm locale={locale} />
    </div>
  );
}
