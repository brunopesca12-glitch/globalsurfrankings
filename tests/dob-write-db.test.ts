import { afterAll, describe, expect, it } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { encryptStoredBirthDates } from "@/lib/dob-backfill";
import { prisma } from "@/lib/db";

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const raw = local ? new PrismaClient() : null;
const prefix = `dob-write-${Date.now()}`;

describe.skipIf(!local)("birth date writes", () => {
  afterAll(async () => {
    if (!raw) return;
    await raw.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await raw.$disconnect();
  });

  it("updates an athlete birth date without writing null into the required column", async () => {
    const user = await raw!.user.create({
      data: {
        email: `${prefix}-athlete@example.com`,
        name: "Athlete Write",
        passwordHash: hashSync("dob-write-test-only", 4),
        birthDate: new Date("1990-04-04"),
        athlete: {
          create: {
            displayName: "Athlete Write",
            slug: `${prefix}-athlete`,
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
    await prisma.athlete.update({
      where: { id: user.athlete!.id },
      data: { birthDate: new Date("2012-05-04T00:00:00.000Z") },
    });
    const stored = await raw!.athlete.findUnique({
      where: { id: user.athlete!.id },
      select: { birthDate: true, birthDateEnc: true },
    });
    expect(stored?.birthDate.toISOString().slice(0, 10)).toBe("1970-01-01");
    expect(stored?.birthDateEnc).toMatch(/^enc:v1:/);
    const opened = await prisma.athlete.findUnique({
      where: { id: user.athlete!.id },
      select: { birthDate: true },
    });
    expect(opened?.birthDate.toISOString().slice(0, 10)).toBe("2012-05-04");
  });

  it("backfills a clear athlete birth date into birthDateEnc", async () => {
    const user = await raw!.user.create({
      data: {
        email: `${prefix}-backfill@example.com`,
        name: "Backfill",
        passwordHash: hashSync("dob-write-test-only", 4),
        birthDate: new Date("2011-06-06"),
        athlete: {
          create: {
            displayName: "Backfill",
            slug: `${prefix}-backfill`,
            sex: "W",
            birthDate: new Date("2011-06-06"),
            country: "BR",
            verification: "VERIFIED",
            hashtags: [],
          },
        },
      },
      include: { athlete: true },
    });
    expect(await encryptStoredBirthDates()).toBeGreaterThan(0);
    const stored = await raw!.athlete.findUnique({
      where: { id: user.athlete!.id },
      select: { birthDate: true, birthDateEnc: true },
    });
    expect(stored?.birthDate.toISOString().slice(0, 10)).toBe("1970-01-01");
    expect(stored?.birthDateEnc).toMatch(/^enc:v1:/);
    const opened = await prisma.athlete.findUnique({
      where: { id: user.athlete!.id },
      select: { birthDate: true },
    });
    expect(opened?.birthDate.toISOString().slice(0, 10)).toBe("2011-06-06");
  });
});
