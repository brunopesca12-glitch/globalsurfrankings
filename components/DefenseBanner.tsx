import Link from "next/link";
import { deliverConductNotice } from "@/lib/conduct-notice";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { saoPauloDateTime } from "@/lib/retention";

/** Shown on every signed-in page. The defense clock starts the first time the accused sees it. */
export async function DefenseBanner({ userId }: { userId: string }) {
  const [open, user] = await Promise.all([
    prisma.conductCase.findFirst({
      where: { userId, status: { in: ["OPEN", "DEFENSE"] } },
      select: { id: true, noticeDeliveredAt: true, defenseDueAt: true },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { suspendedAt: true } }),
  ]);
  const locale = await getLocale();
  const t = copy(locale);
  if (open) {
    const due = open.noticeDeliveredAt ? open.defenseDueAt : await deliverConductNotice(open.id);
    return (
      <p className="border-b border-stamp/40 bg-white px-5 py-2 text-sm">
        {t.defenseBanner} {due ? saoPauloDateTime(due, locale) : ""}{" "}
        <Link href="/account/defense" className="text-ocean">
          {t.defenseBannerLink}
        </Link>
      </p>
    );
  }
  if (!user?.suspendedAt) return null;
  return <p className="border-b border-stamp/40 bg-white px-5 py-2 text-sm">{t.takedownBanner}</p>;
}
