import { hashSync } from "bcryptjs";
import type { PrismaClient } from "@prisma/client";

/** Test data only in Pool Ride · Men's Open (Bruno 08/12): theme "wave-pool", POOL, OPEN, M. */
export async function poolRideTheme(prisma: PrismaClient, vintage: number) {
  const season = await prisma.season.upsert({
    where: { vintage },
    update: {},
    create: {
      vintage,
      name: `Public log ${vintage}`,
      startsOn: new Date(`${vintage - 1}-11-01`),
      endsOn: new Date(`${vintage}-10-31`),
      ageAsOf: new Date(`${vintage}-10-31`),
    },
  });
  const theme = await prisma.theme.upsert({
    where: { seasonId_slug: { seasonId: season.id, slug: "wave-pool" } },
    update: {},
    create: {
      seasonId: season.id,
      slug: "wave-pool",
      name: "Pool Ride",
      namePt: "Pool Ride",
      finaleOn: new Date(`${vintage}-10-31`),
      sortOrder: 7,
      open: true,
      junior: false,
      masters40: false,
      masters50: false,
      oceanOnly: false,
      poolOnly: true,
    },
  });
  return { season, theme };
}

/** An account with no athlete profile (a judge who never submitted): only the account display name is public. */
export async function judgeWithoutProfile(prisma: PrismaClient, prefix: string, name: string) {
  return prisma.user.create({
    data: { email: `${prefix}-${name}@example.com`, name, passwordHash: hashSync("public-log-test-only", 4) },
  });
}

export async function surfer(prisma: PrismaClient, prefix: string, name: string) {
  return prisma.user.create({
    data: {
      email: `${prefix}-${name}@example.com`,
      name,
      passwordHash: hashSync("public-log-test-only", 4),
      athlete: {
        create: {
          displayName: name,
          slug: `${prefix}-${name}`,
          sex: "M",
          birthDate: new Date("1990-01-01"),
          country: "BR",
          verification: "VERIFIED",
          hashtags: [],
        },
      },
    },
    include: { athlete: true },
  });
}
