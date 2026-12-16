import type { ReactNode } from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { showPreseasonRanking } from "@/lib/staging-ranking-view";

/**
 * Kai 07/12 09:58: staging may show preseason results on /rankings behind
 * GSR_STAGING_RANKING_SEASON_ZERO=1, labelled 'Preseason · staging' in English. With the flag absent, or on a
 * production deployment, preseason is still ignored (E-03 unchanged). Real Postgres, real page.
 */
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => createElement("a", { href }, children),
}));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("@/lib/locale", () => ({ getLocale: async () => "en" }));

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `ranking-preseason-${Date.now()}`;
const NAME = "Henrique Barros Preseason";

async function render(): Promise<string> {
  const { default: RankingPage } = await import("@/app/ranking/page");
  const tree = await RankingPage({ searchParams: Promise.resolve({ theme: "best-tube", division: "OPEN_M" }) });
  return renderToStaticMarkup(tree);
}

describe("showPreseasonRanking", () => {
  it("is off when the flag is absent, off on production even when set, on only for '1' elsewhere", () => {
    expect(showPreseasonRanking({})).toBe(false);
    expect(showPreseasonRanking({ GSR_STAGING_RANKING_SEASON_ZERO: "true" })).toBe(false);
    expect(showPreseasonRanking({ GSR_STAGING_RANKING_SEASON_ZERO: "1", VERCEL_ENV: "production" })).toBe(false);
    expect(showPreseasonRanking({ GSR_STAGING_RANKING_SEASON_ZERO: "1", VERCEL_ENV: "preview" })).toBe(true);
  });
});

describe.skipIf(!local)("/ranking and preseason placements", () => {
  const saved = { flag: process.env.GSR_STAGING_RANKING_SEASON_ZERO, vercel: process.env.VERCEL_ENV };

  beforeAll(async () => {
    const db = prisma!;
    const season = await db.season.upsert({
      where: { vintage: 2026 },
      update: {},
      create: {
        vintage: 2026,
        name: "Preseason 2026",
        startsOn: new Date("2026-12-01"),
        endsOn: new Date("2026-12-31"),
        ageAsOf: new Date("2026-12-31"),
        countsForRanking: false,
      },
    });
    const theme = await db.theme.upsert({
      where: { seasonId_slug: { seasonId: season.id, slug: "best-tube" } },
      update: {},
      create: {
        seasonId: season.id,
        slug: "best-tube",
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
    const board = await db.board.upsert({
      where: { themeId_category_sex: { themeId: theme.id, category: "OPEN", sex: "M" } },
      update: {},
      create: { themeId: theme.id, category: "OPEN", sex: "M" },
    });
    const user = await db.user.create({
      data: {
        email: `${prefix}@example.com`,
        name: NAME,
        passwordHash: hashSync("ranking-preseason-test-only", 4),
        role: "ATHLETE",
        birthDate: new Date("1990-04-04"),
        athlete: {
          create: {
            displayName: NAME,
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
    const entry = await db.entry.create({
      data: {
        athleteId: user.athlete!.id,
        themeId: theme.id,
        seasonId: season.id,
        environment: "OCEAN",
        videoUrl: `/media/entries/${prefix}`,
        isoYear: 2026,
        isoWeek: 49,
        tollCents: 0,
        status: "PLACED",
        category: "OPEN",
        sex: "M",
        createdAt: new Date("2026-12-01T12:00:00.000Z"),
      },
    });
    await db.placement.create({ data: { boardId: board.id, entryId: entry.id, athleteId: user.athlete!.id, place: 950 } });
  });

  afterEach(() => {
    if (saved.flag == null) delete process.env.GSR_STAGING_RANKING_SEASON_ZERO;
    else process.env.GSR_STAGING_RANKING_SEASON_ZERO = saved.flag;
    if (saved.vercel == null) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = saved.vercel;
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.placement.deleteMany({ where: { entry: { athlete: { slug: prefix } } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("flag absent: a placed preseason wave is ignored (E-03) and there is no staging label", async () => {
    delete process.env.GSR_STAGING_RANKING_SEASON_ZERO;
    const html = await render();
    expect(html).not.toContain(NAME);
    expect(html).not.toContain("Preseason · staging");
    expect(html).not.toContain("Pré-temporada · staging");
  });

  it("flag set on a production deployment: still ignored", async () => {
    process.env.GSR_STAGING_RANKING_SEASON_ZERO = "1";
    process.env.VERCEL_ENV = "production";
    const html = await render();
    expect(html).not.toContain(NAME);
    expect(html).not.toContain("Preseason · staging");
    expect(html).not.toContain("Pré-temporada · staging");
  });

  it("flag '1' on staging: the preseason row shows with its clip and the label", async () => {
    process.env.GSR_STAGING_RANKING_SEASON_ZERO = "1";
    process.env.VERCEL_ENV = "preview";
    const html = await render();
    expect(html).toContain(NAME);
    expect(html).toContain("Preseason · staging");
    expect(html).not.toContain("Pré-temporada · staging");
    expect(html).toContain('data-testid="ranking-clip"');
  });
});
