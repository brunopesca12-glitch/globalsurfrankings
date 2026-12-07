import type { ReactNode } from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { isoWeek } from "@/lib/iso-week";

/**
 * Kai 05/12 21:14: a judge who never saw the intro and opens /judge gets the first ballot with
 * its clip, not a text-only welcome screen. Real Postgres, real ensureWeeklyQueue, real page.
 */
const session = vi.hoisted(() => ({ userId: "" }));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => createElement("a", { href }, children),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, set: () => undefined }),
  headers: async () => new Headers(),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/lib/auth", () => ({
  auth: async () => (session.userId ? { user: { id: session.userId, role: "ATHLETE" } } : null),
}));
vi.mock("@/lib/locale", () => ({ getLocale: async () => "en" }));
vi.mock("@/app/actions/ballot", () => ({
  undoPlacement: async () => undefined,
  placeWaveState: async () => ({ status: "idle" }),
  flagWave: async () => undefined,
}));

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `welcome-noblock-${Date.now()}`;
const NOW = "2026-12-02T15:00:00.000Z";
const password = hashSync("welcome-no-block-test-only", 4);

async function render(): Promise<{ html: string } | { redirect: string }> {
  const { default: BallotPage } = await import("@/app/judge/ballot/page");
  try {
    const tree = await BallotPage({ searchParams: Promise.resolve({}) });
    return { html: renderToStaticMarkup(tree) };
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT:")) {
      return { redirect: error.message.slice("REDIRECT:".length) };
    }
    throw error;
  }
}

describe.skipIf(!local)("a non-onboarded judge on /judge gets a ballot with a clip, not the welcome screen", () => {
  const previousNow = process.env.GSR_TEST_NOW;
  let judgeId = "";

  beforeAll(async () => {
    process.env.GSR_TEST_NOW = NOW;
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
    const week = isoWeek(new Date(NOW));
    const person = (name: string, onboarded: boolean) =>
      db.user.create({
        data: {
          email: `${prefix}-${name}@example.com`,
          name,
          passwordHash: password,
          role: "ATHLETE",
          judgeOnboardedAt: onboarded ? new Date(NOW) : null,
          birthDate: new Date("1990-04-04"),
          athlete: {
            create: {
              displayName: name,
              slug: `${prefix}-${name}`,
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
    for (const name of ["s1", "s2", "s3"]) {
      const surfer = await person(name, true);
      await db.entry.create({
        data: {
          athleteId: surfer.athlete!.id,
          themeId: theme.id,
          seasonId: season.id,
          environment: "OCEAN",
          videoUrl: `https://video.gsr.surf/demo/${prefix}-${name}.mp4`,
          isoYear: week.isoYear,
          isoWeek: week.isoWeek,
          tollCents: 0,
          status: "SUBMITTED",
          category: "OPEN",
          sex: "M",
        },
      });
    }
    // Bruno's case: an adult with no own entry who never pressed Start.
    judgeId = (await person("judge", false)).id;
    session.userId = judgeId;
  });

  afterAll(async () => {
    if (previousNow == null) delete process.env.GSR_TEST_NOW;
    else process.env.GSR_TEST_NOW = previousNow;
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("first visit: no redirect to welcome, a <video> for the drawn wave, the intro line, and 'N of 8 waiting'", async () => {
    const out = await render();
    expect("redirect" in out ? out.redirect : null).toBeNull();
    const html = (out as { html: string }).html;
    const ballot = await prisma!.ballot.findFirst({
      where: { userId: judgeId, status: "OPEN" },
      orderBy: { createdAt: "asc" },
    });
    expect(ballot).not.toBeNull();
    expect(html).toMatch(/<video[^>]*src="\/judge\/media\/[a-z0-9]+\/drawn"/);
    expect(html).toContain('data-testid="judge-intro"');
    expect(html).toContain('href="/judge/history"');
    const open = await prisma!.ballot.count({ where: { userId: judgeId, status: "OPEN" } });
    expect(open).toBe(3);
    expect(html).toContain(`${open} of 8 waiting`);
    const user = await prisma!.user.findUnique({ where: { id: judgeId } });
    expect(user?.judgeOnboardedAt).not.toBeNull();
  });

  it("reload: same ballot and clip, no intro, no new ballots", async () => {
    const before = await prisma!.ballot.count({ where: { userId: judgeId } });
    const out = await render();
    const html = (out as { html: string }).html;
    expect(html).toMatch(/<video[^>]*src="\/judge\/media\/[a-z0-9]+\/drawn"/);
    expect(html).not.toContain('data-testid="judge-intro"');
    expect(await prisma!.ballot.count({ where: { userId: judgeId } })).toBe(before);
  });

  it("the old /judge/welcome URL forwards to the ballot", async () => {
    const { default: WelcomePage } = await import("@/app/judge/welcome/page");
    await expect(WelcomePage()).rejects.toThrow("REDIRECT:/judge/ballot");
  });
});
