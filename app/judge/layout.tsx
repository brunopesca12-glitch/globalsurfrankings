import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { activeBanMessage, isBanActive } from "@/lib/ban";

export default async function JudgeLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user) return redirectToSignIn(locale);
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountStatus: true, bannedAt: true, bannedUntil: true },
  });
  if (user?.accountStatus === "PENDING_GUARDIAN") redirect(keepPtPath("/guardian", locale));
  if (user && isBanActive(user)) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="font-serif text-5xl">{activeBanMessage(user, locale)}</h1>
      </div>
    );
  }
  return <div className="pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">{children}</div>;
}
