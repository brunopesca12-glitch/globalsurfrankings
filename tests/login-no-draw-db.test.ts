import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { compareSync, hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { isoWeek } from "@/lib/iso-week";

const req = vi.hoisted(() => ({ headers: new Headers() }));
const authUsers = vi.hoisted(() => ({ prismaRef: null as null | { user: { findUnique: (a: unknown) => Promise<{ passwordHash: string } | null> } } }));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, set: () => undefined }),
  headers: async () => req.headers,
}));
vi.mock("next-auth", () => ({ AuthError: class AuthError extends Error {} }));
// Only the credential check is replaced; the user lookup, the destination and the queue run for real.
vi.mock("@/lib/auth", () => ({
  signIn: async (_provider: string, creds: { email: string; password: string }) => {
    const user = await authUsers.prismaRef!.user.findUnique({ where: { email: creds.email } });
    if (!user || !compareSync(creds.password, user.passwordHash)) {
      return "https://gsr.surf/sign-in?error=CredentialsSignin";
    }
    return "https://gsr.surf/ok";
  },
}));
vi.mock("@/app/actions/guardian", () => ({ sendGuardianConsentEmail: async () => "sent" }));

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `login-nodraw-${Date.now()}`;
const PASSWORD = "password1";
const NOW = "2026-12-02T15:00:00.000Z";

async function redirectOf(run: () => Promise<unknown>): Promise<string> {
  try {
    const result = await run();
    throw new Error(`expected redirect, got ${JSON.stringify(result)}`);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT:")) return error.message.slice("REDIRECT:".length);
    throw error;
  }
}

function loginForm(email: string, password = PASSWORD, callbackUrl = "") {
  const data = new FormData();
  data.set("email", email);
  data.set("password", password);
  if (callbackUrl) data.set("callbackUrl", callbackUrl);
  return data;
}

describe.skipIf(!local)("login and sign-up never draw ballots", () => {
  const previousNow = process.env.GSR_TEST_NOW;
  let seasonId = "";
  let tubeId = "";
  let judgeId = "";
  const email = `${prefix}-judge@example.com`;

  async function ballotCount() {
    return prisma!.ballot.count({ where: { user: { email: { startsWith: prefix } } } });
  }

  async function surfer(name: string, onboarded: boolean) {
    return prisma!.user.create({
      data: {
        email: `${prefix}-${name}@example.com`,
        name,
        passwordHash: hashSync(PASSWORD, 4),
        role: "ATHLETE",
        judgeOnboardedAt: onboarded ? new Date(NOW) : null,
        birthDate: new Date("1980-12-10"),
        athlete: {
          create: {
            displayName: name,
            slug: `${prefix}-${name}`,
            sex: "M",
            birthDate: new Date("1980-12-10"),
            country: "BR",
            verification: "VERIFIED",
            hashtags: [],
          },
        },
      },
      include: { athlete: true },
    });
  }

  async function wave(athleteId: string) {
    const week = isoWeek(new Date(NOW));
    return prisma!.entry.create({
      data: {
        athleteId,
        themeId: tubeId,
        seasonId,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/demo/${prefix}/${athleteId}`,
        isoYear: week.isoYear,
        isoWeek: week.isoWeek,
        tollCents: 0,
        status: "SUBMITTED",
        category: "OPEN",
        sex: "M",
      },
    });
  }

  beforeAll(async () => {
    process.env.GSR_TEST_NOW = NOW;
    authUsers.prismaRef = prisma as never;
    const season = await prisma!.season.upsert({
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
    const theme = await prisma!.theme.upsert({
      where: { seasonId_slug: { seasonId, slug: "best-tube" } },
      update: {},
      create: {
        seasonId,
        slug: "best-tube",
        name: "Best Tube",
        namePt: "Best Tube",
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
    tubeId = theme.id;
  });

  beforeEach(async () => {
    req.headers = new Headers({ "next-url": "/sign-in" });
    await prisma!.user.deleteMany({ where: { email: { startsWith: prefix } } });
    // Other surfers' open waves in the open judging week. The judge has no wave of their own.
    for (const name of ["a", "b", "c"]) {
      const other = await surfer(`other-${name}`, true);
      await wave(other.athlete!.id);
    }
    const judge = await prisma!.user.create({
      data: {
        email,
        name: "Judge",
        passwordHash: hashSync(PASSWORD, 4),
        role: "ATHLETE",
        birthDate: new Date("1980-12-10"),
        athlete: {
          create: {
            displayName: "Judge",
            slug: `${prefix}-judge`,
            sex: "M",
            birthDate: new Date("1980-12-10"),
            country: "BR",
            verification: "VERIFIED",
            hashtags: [],
          },
        },
      },
    });
    judgeId = judge.id;
  });

  afterAll(async () => {
    if (previousNow == null) delete process.env.GSR_TEST_NOW;
    else process.env.GSR_TEST_NOW = previousNow;
    await prisma!.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma!.$disconnect();
  });

  it("a wrong password creates 0 ballots", async () => {
    const { login } = await import("@/app/actions/auth");
    const result = await login({ error: null }, loginForm(email, "wrong-password"));
    expect(result).toEqual({ error: "Invalid email or password." });
    expect(await ballotCount()).toBe(0);
  });

  it("callbackUrl=/enter and /pt/enter land on /enter with 0 ballots, even with waves open", async () => {
    const { login } = await import("@/app/actions/auth");
    await expect(redirectOf(() => login({ error: null }, loginForm(email, PASSWORD, "/enter")))).resolves.toBe("/enter");
    await expect(redirectOf(() => login({ error: null }, loginForm(email, PASSWORD, "/pt/enter")))).resolves.toBe("/pt/enter");
    req.headers = new Headers({ "next-url": "/pt/sign-in" });
    await expect(redirectOf(() => login({ error: null }, loginForm(email, PASSWORD, "/enter")))).resolves.toBe("/pt/enter");
    expect(await ballotCount()).toBe(0);
  });

  it("no callback and an eligible wave lands on /judge/welcome, and the login itself creates 0 ballots", async () => {
    const { login } = await import("@/app/actions/auth");
    await expect(redirectOf(() => login({ error: null }, loginForm(email)))).resolves.toBe("/judge/welcome");
    expect(await ballotCount()).toBe(0);
    // The draw stays on the judging screens: it still draws 8 there.
    const { ensureWeeklyQueue } = await import("@/lib/judge-queue");
    const queue = await ensureWeeklyQueue(judgeId);
    expect(queue.open).toBeGreaterThan(0);
    expect(await ballotCount()).toBe(queue.open);
  });

  it("an onboarded judge with an eligible wave lands on /judge/ballot, with 0 ballots", async () => {
    await prisma!.user.update({ where: { id: judgeId }, data: { judgeOnboardedAt: new Date(NOW) } });
    const { login } = await import("@/app/actions/auth");
    await expect(redirectOf(() => login({ error: null }, loginForm(email)))).resolves.toBe("/judge/ballot");
    expect(await ballotCount()).toBe(0);
  });

  it("Bruno's case: a new adult with no own entry and open waves signs up and lands on /judge/welcome with 0 ballots", async () => {
    const { register } = await import("@/app/actions/auth");
    const data = new FormData();
    data.set("displayName", "Bruno Case");
    data.set("email", `${prefix}-bruno@example.com`);
    data.set("password", PASSWORD);
    data.set("sex", "M");
    data.set("birthDate", "1980-12-10");
    data.set("country", "BR");
    data.set("city", "Santos");
    data.set("rules", "on");
    data.set("terms", "on");
    req.headers = new Headers({ "next-url": "/sign-up" });
    await expect(redirectOf(() => register({ error: null }, data))).resolves.toBe("/judge/welcome");
    expect(await ballotCount()).toBe(0);
  });

  it("with no eligible wave (only the judge's own), login lands on /enter with the notice and 0 ballots", async () => {
    await prisma!.entry.deleteMany({ where: { athlete: { slug: { startsWith: `${prefix}-other` } } } });
    const own = await wave((await prisma!.athlete.findFirst({ where: { slug: `${prefix}-judge` } }))!.id);
    expect(own.id).toBeTruthy();
    const { login } = await import("@/app/actions/auth");
    await expect(redirectOf(() => login({ error: null }, loginForm(email)))).resolves.toBe("/enter?notice=no-waves");
    req.headers = new Headers({ "next-url": "/pt/sign-in" });
    await expect(redirectOf(() => login({ error: null }, loginForm(email)))).resolves.toBe("/pt/enter?notice=no-waves");
    expect(await ballotCount()).toBe(0);
  });

  it("the read-only check agrees with the draw on the same data", async () => {
    const { readPostAuthJudgeState, ensureWeeklyQueue } = await import("@/lib/judge-queue");
    const before = await readPostAuthJudgeState(judgeId);
    expect(before.hasEligibleWave).toBe(true);
    expect(await ballotCount()).toBe(0);
    const queue = await ensureWeeklyQueue(judgeId);
    expect(queue.open > 0).toBe(before.hasEligibleWave);
  });
});
