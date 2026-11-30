import Link from "next/link";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

/** Shown after sign-in when a defense window is open. It does not depend on email. */
export async function DefenseBanner({ userId }: { userId: string }) {
  const [open, user] = await Promise.all([
    prisma.conductCase.findFirst({
      where: { userId, status: { in: ["OPEN", "DEFENSE"] } },
      select: { id: true },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { suspendedAt: true } }),
  ]);
  if (!open && !user?.suspendedAt) return null;
  const t = copy(await getLocale());
  return (
    <p className="mb-6 border border-stamp/40 bg-white px-3 py-2 text-sm">
      {t.defenseBanner}{" "}
      <Link href="/account/defense" className="text-ocean">
        {t.defenseBannerLink}
      </Link>
    </p>
  );
}
