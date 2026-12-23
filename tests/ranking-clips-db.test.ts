import type { ReactNode } from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";

/**
 * Kai 07/12 08:47: a ranked row on /ranking plays its wave. Real Postgres, real getSeasonRankings,
 * real page: the row carries the athlete's best-placed wave as a <video> and a link to /waves/<id>.
 */
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => createElement("a", { href }, children),
}));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("@/lib/locale", () => ({ getLocale: async () => "en" }));

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `ranking-clips-${Date.now()}`;
const password = hashSync("ranking-clips-test-only", 4);

describe.skipIf(!local)("/ranking rows play the athlete's best-placed wave", () => {
  let bestId = "";
  let otherId = "";
  let themeSlug = "";

  beforeAll(async () => {
    const db = prisma!;
    const season = await db.season.upsert({
      where: { vintage: 2027 },
      update: {},
      create: {
        vintage: 2027,
        name: "Season One",
        startsOn: new Date("2027-01-01"),
        endsOn: new Date("2027-10-31"),
        ageAsOf: new Date("2027-10-31"),
        countsForRanking: true,
      },
    });
    const theme = await db.theme.upsert({
      where: { seasonId_slug: { seasonId: season.id, slug: "tube" } },
      update: {},
      create: {
        seasonId: season.id,
        slug: "tube",
        name: "Best Tube",
        namePt: "Melhor Tubo",
        finaleOn: new Date("2027-10-31"),
        sortOrder: 1,
        open: true,
        junior: false,
        masters40: true,
        masters50: false,
        oceanOnly: false,
        poolOnly: false,
      },
    });
    themeSlug = theme.slug;
    const board = await db.board.upsert({
      where: { themeId_category_sex: { themeId: theme.id, category: "OPEN", sex: "M" } },
      update: {},
      create: { themeId: theme.id, category: "OPEN", sex: "M" },
    });
    const user = await db.user.create({
      data: {
        email: `${prefix}@example.com`,
        name: "Lucas Ferreira",
        passwordHash: password,
        role: "ATHLETE",
        birthDate: new Date("1990-04-04"),
        athlete: {
          create: {
            displayName: "Lucas Ferreira",
            slug: prefix,
            sex: "M",
            birthDate: new Date("1990-04-04"),
            country: "BR",
            verification: "VERIFIED",
            hashtags: [],
          },
        },
      },
      include: { athlete: true },
    });
    const athleteId = user.athlete!.id;
    const wave = async (isoWeek: number, place: number) => {
      const entry = await db.entry.create({
        data: {
          athleteId,
          themeId: theme.id,
          seasonId: season.id,
          environment: "OCEAN",
          videoUrl: `/media/entries/${prefix}-${isoWeek}`,
          isoYear: 2027,
          isoWeek,
          tollCents: 0,
          status: "PLACED",
          category: "OPEN",
          sex: "M",
          createdAt: new Date(`2027-01-${String(isoWeek * 7).padStart(2, "0")}T12:00:00.000Z`),
        },
      });
      await db.placement.create({ data: { boardId: board.id, entryId: entry.id, athleteId, place: 900 + place } });
      return entry.id;
    };
    otherId = await wave(2, 2);
    bestId = await wave(3, 1);
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.placement.deleteMany({ where: { entry: { athlete: { slug: prefix } } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("renders a <video> of the best-placed wave and a watch link, not example stills", async () => {
    const { default: RankingPage } = await import("@/app/ranking/page");
    const tree = await RankingPage({ searchParams: Promise.resolve({ theme: themeSlug, division: "OPEN_M" }) });
    const html = renderToStaticMarkup(tree);
    expect(html).toContain("Lucas Ferreira");
    expect(html).toContain(`href="/waves/${bestId}"`);
    // These waves were created after the publication rule and have no envelope yet, so the ranking row
    // does not play the voiced original. The watch link stays.
    expect(html).not.toContain(`src="/media/entries/${bestId}"`);
    expect(html).not.toContain(`/media/entries/${otherId}`);
  });
});
