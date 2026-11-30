import { afterAll, describe, expect, it, vi } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { pointsForAthlete } from "@/lib/data";

const session = vi.hoisted(() => ({ id: "", role: "ATHLETE" as "ADMIN" | "ATHLETE" }));

vi.mock("@/lib/auth", () => ({
  auth: async () => (session.id ? { user: { id: session.id, role: session.role } } : null),
}));

vi.mock("next/cache", () => ({
  revalidatePath: () => undefined,
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

import { removeEntry } from "@/app/actions/review";
import { getSeasonRankings } from "@/lib/data";

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `remove-placed-${Date.now()}`;

async function catchRedirect(run: () => Promise<void>): Promise<string> {
  try {
    await run();
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT ")) return error.message.slice("REDIRECT ".length);
    throw error;
  }
  throw new Error("expected redirect");
}

describe.skipIf(!local)("the desk can take a placed wave off the board", () => {
  afterAll(async () => {
    if (!prisma) return;
    const users = await prisma.user.findMany({ where: { email: { startsWith: prefix } }, select: { id: true } });
    const ids = users.map((user) => user.id);
    await prisma.placement.deleteMany({ where: { athlete: { userId: { in: ids } } } });
    await prisma.entryRemoval.deleteMany({ where: { removedById: { in: ids } } });
    await prisma.ballot.deleteMany({ where: { OR: [{ userId: { in: ids } }, { entry: { athlete: { userId: { in: ids } } } }] } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  });

  it("drops that entry's points, leaves the other entry and its ballot, and writes a short log", async () => {
    if (!prisma) return;
    const season = await prisma.season.findUnique({ where: { vintage: 2027 }, include: { themes: true } });
    const theme = season?.themes.find((item) => item.slug === "best-tube");
    expect(theme).toBeTruthy();
    if (!season || !theme) return;

    const admin = await prisma.user.create({
      data: {
        email: `${prefix}-desk@example.com`,
        name: "Desk",
        passwordHash: hashSync("remove-placed-test", 4),
        role: "ADMIN",
      },
    });
    const surfer = await prisma.user.create({
      data: {
        email: `${prefix}-a@example.com`,
        name: "Ada",
        passwordHash: hashSync("remove-placed-test", 4),
        role: "ATHLETE",
        athlete: {
          create: {
            displayName: "Ada",
            slug: `${prefix}-a`,
            sex: "M",
            birthDate: new Date("1994-01-01"),
            country: "BR",
            verification: "VERIFIED",
            hashtags: [],
          },
        },
      },
      include: { athlete: true },
    });
    const other = await prisma.user.create({
      data: {
        email: `${prefix}-b@example.com`,
        name: "Bea",
        passwordHash: hashSync("remove-placed-test", 4),
        role: "ATHLETE",
        athlete: {
          create: {
            displayName: "Bea",
            slug: `${prefix}-b`,
            sex: "M",
            birthDate: new Date("1995-01-01"),
            country: "BR",
            verification: "VERIFIED",
            hashtags: [],
          },
        },
      },
      include: { athlete: true },
    });

    const board = await prisma.board.upsert({
      where: { themeId_category_sex: { themeId: theme.id, category: "OPEN", sex: "M" } },
      update: {},
      create: { themeId: theme.id, category: "OPEN", sex: "M" },
    });
    const createdAt = new Date("2027-02-02T12:00:00.000Z");
    const removed = await prisma.entry.create({
      data: {
        athleteId: surfer.athlete!.id,
        themeId: theme.id,
        seasonId: season.id,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/${prefix}/a`,
        isoYear: 2027,
        isoWeek: 6,
        tollCents: 0,
        status: "PLACED",
        category: "OPEN",
        sex: "M",
        createdAt,
      },
    });
    const kept = await prisma.entry.create({
      data: {
        athleteId: other.athlete!.id,
        themeId: theme.id,
        seasonId: season.id,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/${prefix}/b`,
        isoYear: 2027,
        isoWeek: 6,
        tollCents: 0,
        status: "PLACED",
        category: "OPEN",
        sex: "M",
        createdAt,
      },
    });
    await prisma.placement.create({ data: { boardId: board.id, entryId: removed.id, athleteId: surfer.athlete!.id, place: 1 } });
    await prisma.placement.create({ data: { boardId: board.id, entryId: kept.id, athleteId: other.athlete!.id, place: 2 } });
    const ballot = await prisma.ballot.create({
      data: {
        userId: admin.id,
        entryId: removed.id,
        college: "ATHLETES",
        isoYear: 2027,
        isoWeek: 6,
        hi: 1,
        status: "SEALED",
      },
    });

    const before = pointsForAthlete(await getSeasonRankings(), other.athlete!.id);
    expect(before).toBeGreaterThan(0);

    session.id = surfer.id;
    session.role = "ATHLETE";
    const denied = new FormData();
    denied.set("entryId", removed.id);
    denied.set("reason", "wave-fraud");
    expect(await catchRedirect(() => removeEntry(denied))).toBe("/sign-in");
    expect((await prisma.entry.findUnique({ where: { id: removed.id } }))?.status).toBe("PLACED");

    session.id = admin.id;
    session.role = "ADMIN";
    const bad = new FormData();
    bad.set("entryId", removed.id);
    bad.set("reason", "not-a-reason");
    expect(await catchRedirect(() => removeEntry(bad))).toBe("/admin/review?error=reason");
    expect((await prisma.entry.findUnique({ where: { id: removed.id } }))?.status).toBe("PLACED");

    const form = new FormData();
    form.set("entryId", removed.id);
    form.set("reason", "wave-fraud");
    expect(await catchRedirect(() => removeEntry(form))).toBe("/admin/review?saved=removed");

    const afterRow = await prisma.entry.findUnique({ where: { id: removed.id }, include: { placement: true } });
    expect(afterRow?.status).toBe("REMOVED");
    expect(afterRow?.placement).toBeNull();
    expect(await prisma.ballot.findUnique({ where: { id: ballot.id } })).toBeTruthy();
    const keptRow = await prisma.entry.findUnique({ where: { id: kept.id }, include: { placement: true } });
    expect(keptRow?.status).toBe("PLACED");
    expect(keptRow?.placement?.place).toBe(2);

    const log = await prisma.entryRemoval.findFirst({ where: { entryId: removed.id } });
    expect(log?.removedById).toBe(admin.id);
    expect(log?.reason).toBe("Wave fraud");
    expect(log?.removedAt).toBeInstanceOf(Date);

    const after = pointsForAthlete(await getSeasonRankings(), other.athlete!.id);
    expect(after).toBe(before);
    expect(pointsForAthlete(await getSeasonRankings(), surfer.athlete!.id)).toBe(0);

    const listed = await prisma.entry.findFirst({ where: { id: removed.id, status: "PLACED" } });
    expect(listed).toBeNull();
  });
});
