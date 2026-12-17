import { ageBand, saoPauloToday } from "@/lib/age";
import { SEASON_SLUGS } from "@/lib/catalogue";
import { payoutsEnabled } from "@/lib/prize";
import { SEASON_ONE } from "@/lib/seasons";
import type { CategoryCode } from "@/lib/category";
import { prisma } from "@/lib/db";
import {
  buildPublication,
  type OrderBallot,
  type OrderPlacement,
  type Publication,
} from "@/lib/payment-orders";

export class PayoutsClosedError extends Error {
  constructor() {
    super("Season One does not publish payment orders.");
    this.name = "PayoutsClosedError";
  }
}

/**
 * Reads verdicts and registered wallets and publishes payment orders.
 * It does not sign, transfer, or call a payments API.
 * Season One refuses before any order is built unless GSR_PAYOUTS_ENABLED is on.
 */
export async function loadPublication(): Promise<Publication> {
  if (!payoutsEnabled()) throw new PayoutsClosedError();
  const themes = await prisma.theme.findMany({
    where: { season: { vintage: SEASON_ONE.vintage }, slug: { in: [...SEASON_SLUGS] } },
    select: { id: true, slug: true, name: true },
  });
  const themeById = new Map(themes.map((theme) => [theme.id, theme]));
  const themeIds = themes.map((theme) => theme.id);

  const [placed, entrants, ballots] = await Promise.all([
    prisma.placement.findMany({
      where: { entry: { themeId: { in: themeIds }, status: "PLACED", voidedAt: null } },
      include: { athlete: true, entry: true },
    }),
    prisma.entry.findMany({
      where: { themeId: { in: themeIds }, status: { in: ["SUBMITTED", "PLACED"] }, voidedAt: null },
      select: { themeId: true, category: true, sex: true },
    }),
    prisma.ballot.findMany({
      where: {
        status: "SEALED",
        college: { in: ["LEGENDS", "PROFESSIONALS"] },
        entry: { themeId: { in: themeIds } },
      },
      include: { user: { include: { athlete: true } } },
    }),
  ]);

  const placements: OrderPlacement[] = [];
  for (const row of placed) {
    const theme = themeById.get(row.entry.themeId);
    if (!theme) continue;
    // Junior and Masters 50+ are retired for Season One; older rows are not paid.
    if (row.entry.category !== "OPEN" && row.entry.category !== "MASTERS_40") continue;
    placements.push({
      entryId: row.entryId,
      athleteId: row.athleteId,
      displayName: row.athlete.displayName,
      themeSlug: theme.slug,
      themeName: theme.name,
      category: row.entry.category as "OPEN" | "MASTERS_40",
      sex: row.entry.sex,
      place: row.place,
      weeklyPlace: row.entry.weeklyPlace,
      isoYear: row.entry.isoYear,
      isoWeek: row.entry.isoWeek,
      walletNetwork: row.athlete.walletNetwork,
      walletAddress: row.athlete.walletAddress,
      minor: personIsMinor(row.athlete.birthDate),
    });
  }

  const fieldCounts = new Map<string, number>();
  for (const entry of entrants) {
    const theme = themeById.get(entry.themeId);
    if (!theme) continue;
    const key = `${theme.slug}:${entry.category}:${entry.sex}`;
    fieldCounts.set(key, (fieldCounts.get(key) ?? 0) + 1);
  }

  const judgeBallots: OrderBallot[] = ballots.map((ballot) => ({
    userId: ballot.userId,
    displayName: judgeLabel(ballot.user),
    college: ballot.college as "LEGENDS" | "PROFESSIONALS",
    isoYear: ballot.isoYear,
    isoWeek: ballot.isoWeek,
    walletNetwork: ballot.user.athlete?.walletNetwork ?? null,
    walletAddress: ballot.user.athlete?.walletAddress ?? null,
    minor: personIsMinor(ballot.user.athlete?.birthDate ?? ballot.user.birthDate),
  }));

  return buildPublication({
    placements,
    fields: [...fieldCounts.entries()].map(([key, count]) => {
      const [themeSlug, category, sex] = key.split(":");
      return {
        themeSlug: themeSlug ?? "",
        category: category as CategoryCode,
        sex: sex === "W" ? "W" : "M",
        entrants: count,
      };
    }),
    ballots: judgeBallots,
  });
}

function personIsMinor(birth: Date | null | undefined): boolean {
  if (!birth) return false;
  const band = ageBand(birth.toISOString().slice(0, 10), saoPauloToday());
  return band != null && band !== "18+";
}

function judgeLabel(user: {
  name: string;
  judgeNamePublic: boolean;
  athlete: { displayName: string } | null;
}): string {
  if (user.athlete?.displayName.trim()) return user.athlete.displayName.trim();
  if (user.judgeNamePublic && user.name.trim()) return user.name.trim();
  return "Judge";
}
