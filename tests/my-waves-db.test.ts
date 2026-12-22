import type { ReactNode } from "react";
import { createElement } from "react";
import { renderToReadableStream } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { isoWeek } from "@/lib/iso-week";

/**
 * Ordem 12/12 parte B against real Postgres: the real /my-waves page for a surfer with three waves
 * (awaiting, desk review, ranked), and the real createSubRanking action. Pool Ride · Men's Open only, synthetic names.
 */
const session = vi.hoisted(() => ({ userId: "", role: "ATHLETE" }));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
  usePathname: () => "/my-waves",
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { ...props, href }, children),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, set: () => undefined }),
  headers: async () => new Headers(),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/lib/auth", () => ({
  auth: async () => (session.userId ? { user: { id: session.userId, role: session.role } } : null),
}));
vi.mock("@/lib/locale", () => ({ getLocale: async () => "en" }));

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
if (process.env.CI && !local) throw new Error("CI integration tests need Postgres at localhost.");
const prisma = local ? new PrismaClient() : null;
const stamp = Date.now();
const prefix = `mywaves-${stamp}`;
/** Sub-ranking names are letters and digits only. */
const tagPrefix = `mw${stamp}`;
const NOW = "2026-12-09T15:00:00.000Z";
const password = hashSync("my-waves-test-only", 4);

async function renderMyWaves(): Promise<string> {
  const { default: Page } = await import("@/app/my-waves/page");
  // The page nests an async server component (WavesPanel), so stream-render it.
  const stream = await renderToReadableStream(await Page({}));
  await stream.allReady;
  return new Response(stream).text();
}

describe.skipIf(!local)("My Waves and sub-rankings on Postgres", () => {
  const previousNow = process.env.GSR_TEST_NOW;
  const ids: Record<string, string> = {};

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
      where: { seasonId_slug: { seasonId: season.id, slug: "pool-tube" } },
      update: {},
      create: {
        seasonId: season.id,
        slug: "pool-tube",
        name: "Pool Ride",
        namePt: "Pool Ride",
        finaleOn: new Date("2027-10-31"),
        sortOrder: 7,
        open: true,
        junior: false,
        masters40: true,
        masters50: false,
        oceanOnly: false,
        poolOnly: true,
      },
    });
    const person = (name: string, birth: string, extra: { hashtags?: string[]; signedUpMinor?: boolean; publicOptIn?: boolean } = {}) =>
      db.user.create({
        data: {
          email: `${prefix}-${name}@example.com`,
          name,
          passwordHash: password,
          role: "ATHLETE",
          birthDate: new Date(birth),
          signedUpMinor: extra.signedUpMinor ?? false,
          publicOptIn: extra.publicOptIn ?? false,
          athlete: {
            create: {
              displayName: name,
              slug: `${prefix}-${name}`,
              sex: "M",
              birthDate: new Date(birth),
              country: "BR",
              verification: "VERIFIED",
              hashtags: extra.hashtags ?? [],
            },
          },
        },
        include: { athlete: true },
      });
    const surfer = await person("alfa", "1990-04-04", { hashtags: [`${tagPrefix}ipanema`] });
    ids.surfer = surfer.id;
    ids.athlete = surfer.athlete!.id;
    ids.other = (await person("beta", "1991-05-05", { hashtags: [`${tagPrefix}saquarema`] })).id;
    // A 15-year-old stand-in (synthetic) to prove a private profile cannot create a sub-ranking.
    ids.teen = (await person("gama", "2011-06-06", { signedUpMinor: true })).id;
    const week = isoWeek(new Date(NOW));
    const entry = (n: number, status: "SUBMITTED" | "PLACED", reviewStatus: "CLEAR" | "PENDING_REVIEW") =>
      db.entry.create({
        data: {
          athleteId: ids.athlete,
          themeId: theme.id,
          seasonId: season.id,
          environment: "POOL",
          videoUrl: `https://video.gsr.surf/demo/${prefix}-${n}.mp4`,
          spot: "Synthetic Pool",
          isoYear: week.isoYear,
          isoWeek: week.isoWeek - n,
          tollCents: 0,
          status,
          reviewStatus,
          category: "OPEN",
          sex: "M",
        },
      });
    ids.awaiting = (await entry(0, "SUBMITTED", "CLEAR")).id;
    ids.review = (await entry(1, "SUBMITTED", "PENDING_REVIEW")).id;
    ids.ranked = (await entry(2, "PLACED", "CLEAR")).id;
    await prisma!.entryMedia.create({ data: { entryId: ids.ranked, mimeType: "video/mp4", envelopedPath: "enveloped/synthetic-ranked.mp4" } });
    session.userId = ids.surfer;
  });

  afterAll(async () => {
    if (previousNow == null) delete process.env.GSR_TEST_NOW;
    else process.env.GSR_TEST_NOW = previousNow;
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("/my-waves renders for the owner (no redirect) with each wave's status, a player where cleared, and DOWNLOAD / POST only on the ranked one", async () => {
    const html = await renderMyWaves();
    expect(html).toContain('data-testid="my-waves-page"');
    expect(html.match(/data-testid="my-wave"/g)).toHaveLength(3);
    expect(html).toContain("Awaiting judges");
    expect(html).not.toContain("Awaiting for judges");
    expect(html).not.toContain("Awaiting verdict");
    expect(html).toContain("Judged, ranked");
    expect(html).toContain("In review");
    // awaiting with no envelope yet: "being prepared" (the platform renders it, Bruno 12/12 16:15); ranked: the rendered envelope plays
    expect(html).toContain('data-status="awaiting" data-playback="preparing"');
    expect(html).toContain('data-status="in-review" data-playback="none"');
    expect(html).toContain('data-status="ranked" data-playback="enveloped"');
    expect(html.match(/data-testid="my-wave-download"/g)).toHaveLength(1);
    expect(html).toContain(`href="/media/entries/${ids.ranked}/enveloped?download=1"`);
    expect(html).toContain(`src="/media/entries/${ids.ranked}/enveloped"`);
    // the download block names the surfer and the spot, from the row (Pool Ride · Men's Open only)
    expect(html).toContain('data-testid="my-wave-download-caption"');
    expect(html).toContain("Synthetic Pool");
  });

  it("the judges' queue is untouched by showing the surfer the envelope: the entry row still points at the original", async () => {
    const row = await prisma!.entry.findUnique({ where: { id: ids.ranked }, select: { videoUrl: true } });
    expect(row?.videoUrl).toContain(`${prefix}-2.mp4`);
  });

  it("createSubRanking: a new name is created, carried on the profile, visible in the public list at once with one surfer", async () => {
    const { createSubRanking } = await import("@/app/actions/subranking-picks");
    const { listHashtagCounts } = await import("@/lib/data");
    const name = `${tagPrefix}Solo`;
    const key = name.toLowerCase().replace(/[^a-z0-9]+/g, "");
    const result = await createSubRanking(`#${name}`);
    expect(result).toMatchObject({ ok: true, tag: key, created: true });
    const counts = await listHashtagCounts();
    expect(counts.find((item) => item.tag === key)?.participants).toBe(1);
    const athlete = await prisma!.athlete.findUnique({ where: { id: ids.athlete } });
    expect(athlete?.hashtags).toContain(key);
    const picks = await prisma!.subRankingPick.findUnique({ where: { userId: ids.surfer } });
    expect(picks?.tags).toContain(key);
  });

  it("createSubRanking: the same name typed with other case, accents and '#' joins the existing one instead of duplicating it", async () => {
    const { createSubRanking } = await import("@/app/actions/subranking-picks");
    session.userId = ids.other;
    const existing = `${tagPrefix}ipanema`; // carried by the first surfer
    const result = await createSubRanking(`##${existing.toUpperCase()}`);
    expect(result).toMatchObject({ ok: true, tag: existing, created: false });
    const rows = await prisma!.athlete.findMany({ where: { hashtags: { has: existing } } });
    expect(rows).toHaveLength(2);
    const other = await prisma!.athlete.findUnique({ where: { userId: ids.other } });
    expect(other?.hashtags.filter((tag) => tag === existing)).toHaveLength(1);
    session.userId = ids.surfer;
  });

  it("createSubRanking: a similar-but-different name never blocks", async () => {
    const { createSubRanking } = await import("@/app/actions/subranking-picks");
    const similar = `${tagPrefix}ipanemas`;
    const result = await createSubRanking(similar);
    expect(result).toMatchObject({ ok: true, tag: similar, created: true });
  });

  it("createSubRanking: signed out, no athlete profile, a minor's private profile, and a full profile are refused", async () => {
    const { createSubRanking } = await import("@/app/actions/subranking-picks");
    session.userId = "";
    expect(await createSubRanking("anything")).toEqual({ ok: false, error: "signIn" });
    session.userId = ids.teen;
    expect(await createSubRanking("anything")).toEqual({ ok: false, error: "noProfile" });
    expect((await prisma!.athlete.findUnique({ where: { userId: ids.teen } }))?.hashtags).toEqual([]);
    session.userId = ids.surfer;
    expect(await createSubRanking("a")).toEqual({ ok: false, error: "short" });
    await prisma!.athlete.update({ where: { id: ids.athlete }, data: { hashtags: Array.from({ length: 8 }, (_, i) => `${tagPrefix}f${i}`) } });
    expect(await createSubRanking(`${tagPrefix}ninth`)).toEqual({ ok: false, error: "full" });
  });
});
