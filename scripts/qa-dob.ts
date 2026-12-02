import { PrismaClient } from "@prisma/client";
import { parseDateOnly } from "../lib/category";
import { assertQaHarness } from "../lib/qa-clock";
import { assertSeedAllowed } from "../prisma/seed-guard";

assertSeedAllowed();

const email = process.argv[2]?.trim().toLowerCase() ?? "";
const birth = process.argv[3]?.trim() ?? "";

async function main() {
  assertQaHarness();
  if (!email || !parseDateOnly(birth)) {
    console.error("Usage: npx tsx scripts/qa-dob.ts <email> <YYYY-MM-DD>");
    process.exit(1);
  }
  const prisma = new PrismaClient();
  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, athlete: { select: { id: true } } },
    });
    if (!user) {
      console.error("No account with that email.");
      process.exit(1);
    }
    const birthDate = new Date(`${birth}T00:00:00.000Z`);
    await prisma.user.update({ where: { id: user.id }, data: { birthDate } });
    if (user.athlete) {
      await prisma.athlete.update({ where: { id: user.athlete.id }, data: { birthDate } });
    }
    console.log(`Updated ${email} to ${birth}. This bypasses the desk age plan and is refused in production.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "qa-dob failed");
  process.exit(1);
});
