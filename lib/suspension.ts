import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import type { Locale } from "@/lib/locale-path";

/** A banned session may open only these two pages. */
export function bannedMayOpen(path: string): boolean {
  return path === "/account" || path === "/pt/account";
}

/** The takedown sentence is stored in English and shown in the page language. */
export function shownSuspensionReason(stored: string | null | undefined, locale: Locale): string | null {
  if (!stored) return null;
  if (stored === copy("en").takedownSuspension) return copy(locale).takedownSuspension;
  return stored;
}

/** True when this account must not judge. Checked before any watch-cookie proof. */
export async function judgingClosed(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { suspendedAt: true, bannedAt: true },
  });
  return !user || user.suspendedAt != null || user.bannedAt != null;
}
