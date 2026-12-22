import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { encryptBirthDate } from "@/lib/dob-crypto";

const session = vi.hoisted(() => ({ userId: "" }));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, getAll: () => [], set: () => undefined }),
  headers: async () => new Headers(),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/lib/auth", () => ({
  auth: async () => (session.userId ? { user: { id: session.userId, role: "ATHLETE" } } : null),
}));
vi.mock("@/lib/locale", () => ({ getLocale: async () => "en" }));
vi.mock("@/lib/judge-media", () => ({
  respondWithVideo: async () => new Response("video", { status: 200 }),
}));

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const raw = local ? new PrismaClient() : null;
const prefix = `enc-minor-${Date.now()}`;
const SUNDAY = new Date("2026-12-20T15:00:00.000Z");
const WEEK = { isoYear: 2026, isoWeek: 51 };

describe.skipIf(!local)("encrypted minor reads", () => {
  const previousNow = process.env.GSR_TEST_NOW;
  let themeId = "";
  let judgeThemeId = "";
  let seasonId = "";

  beforeAll(async () => {
    process.env.GSR_TEST_NOW = SUNDAY.toISOString();
    const season = await raw!.season.upsert({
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
    seasonId = season.id;
    const theme = await raw!.theme.upsert({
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
    themeId = theme.id;
    const judgeTheme = await raw!.theme.upsert({
      where: { seasonId_slug: { seasonId: season.id, slug: "aerial" } },
      update: {},
      create: {
        seasonId: season.id,
        slug: "aerial",
        name: "Aerial",
        namePt: "Aéreo",
        finaleOn: new Date("2027-10-31"),
        sortOrder: 2,
        open: true,
        junior: false,
        masters40: true,
        masters50: false,
        oceanOnly: false,
        poolOnly: false,
      },
    });
    judgeThemeId = judgeTheme.id;
  });

  afterAll(async () => {
    if (previousNow == null) delete process.env.GSR_TEST_NOW;
    else process.env.GSR_TEST_NOW = previousNow;
    if (!raw) return;
    await raw.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await raw.$disconnect();
  });

  async function encryptedUser(name: string, birth: string, athlete: boolean) {
    const enc = encryptBirthDate(birth);
    return raw!.user.create({
      data: {
        email: `${prefix}-${name}@example.com`,
        name,
        passwordHash: hashSync("encrypted-minor-test-only", 4),
        role: "ATHLETE",
        judgeOnboardedAt: SUNDAY,
        birthDate: null,
        birthDateEnc: enc,
        signedUpMinor: true,
        termsVersion: "2026-12-12",
        athlete: athlete
          ? {
              create: {
                displayName: name,
                slug: `${prefix}-${name}`,
                sex: "M",
                birthDate: new Date("1970-01-01"),
                birthDateEnc: enc,
                country: "BR",
                verification: "VERIFIED",
                hashtags: [],
              },
            }
          : undefined,
      },
      include: { athlete: true },
    });
  }

  it("returns the real date when the select asks only for birthDate", async () => {
    const { prisma } = await import("@/lib/db");
    const user = await encryptedUser("reader", "2012-05-04", true);
    const account = await prisma.user.findUnique({ where: { id: user.id }, select: { birthDate: true } });
    const athlete = await prisma.athlete.findUnique({ where: { id: user.athlete!.id }, select: { birthDate: true } });
    expect(account?.birthDate?.toISOString().slice(0, 10)).toBe("2012-05-04");
    expect(athlete?.birthDate.toISOString().slice(0, 10)).toBe("2012-05-04");
    expect(account).not.toHaveProperty("birthDateEnc");
    expect(athlete).not.toHaveProperty("birthDateEnc");
  });

  it("lets an encrypted account with no athlete profile finish the profile", async () => {
    const user = await encryptedUser("finisher", "2012-05-04", false);
    session.userId = user.id;
    const { default: ProfilePage } = await import("@/app/profile/page");
    const html = renderToStaticMarkup((await ProfilePage()) as ReactNode);
    expect(html).toContain("Finish your profile");

    const { completeAthleteProfile } = await import("@/app/actions/profile");
    const form = new FormData();
    form.set("locale", "en");
    form.set("sex", "M");
    form.set("country", "BR");
    const result = await completeAthleteProfile({ error: null, saved: false }, form);
    expect(result).toEqual({ error: null, saved: true });
    const created = await raw!.athlete.findUnique({ where: { userId: user.id }, select: { birthDateEnc: true } });
    expect(created?.birthDateEnc).toBeTruthy();
  });

  it("keeps an encrypted minor's wave in the judging queue and serves it on judge media", async () => {
    const judge = await encryptedUser("judge", "1990-04-04", true);
    await raw!.user.update({ where: { id: judge.id }, data: { signedUpMinor: false, birthDate: null } });
    const minor = await encryptedUser("surfer", "2012-05-04", true);
    const adult = await encryptedUser("adult", "1991-01-01", true);
    await raw!.user.update({ where: { id: adult.id }, data: { signedUpMinor: false } });

    const wave = (athleteId: string, theme = themeId) =>
      raw!.entry.create({
        data: {
          athleteId,
          themeId: theme,
          seasonId,
          environment: "POOL",
          videoUrl: `https://video.gsr.surf/demo/${prefix}-${athleteId}.mp4`,
          spot: "Synthetic Pool",
          isoYear: WEEK.isoYear,
          isoWeek: WEEK.isoWeek,
          tollCents: 0,
          status: "SUBMITTED",
          reviewStatus: "CLEAR",
          category: "OPEN",
          sex: "M",
        },
      });
    await wave(judge.athlete!.id, judgeThemeId);
    const minorWave = await wave(minor.athlete!.id);
    await wave(adult.athlete!.id);

    const { ensureWeeklyQueue } = await import("@/lib/judge-queue");
    await ensureWeeklyQueue(judge.id);
    const drawn = await raw!.ballot.findFirst({ where: { userId: judge.id, entryId: minorWave.id, status: "OPEN" } });
    expect(drawn).not.toBeNull();

    session.userId = judge.id;
    const { GET } = await import("@/app/judge/media/watch/[entryId]/route");
    const response = await GET(new Request(`https://gsr.surf/judge/media/watch/${minorWave.id}`), {
      params: Promise.resolve({ entryId: minorWave.id }),
    });
    expect(response.status).toBe(200);
  });
});
