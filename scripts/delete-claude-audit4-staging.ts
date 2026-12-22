/**
 * Staging-only deletion of the test account claude-audit4.
 * Refuses production. Do not run this against production.
 *
 *   GSR_DELETE_STAGING_ACCOUNT=claude-audit4 npx tsx scripts/delete-claude-audit4-staging.ts
 */
import { PrismaClient } from "@prisma/client";

const TARGET = "claude-audit4";

function refuse(reason: string): never {
  console.error(reason);
  process.exit(1);
}

if (process.env.VERCEL_ENV === "production") refuse("Refusing production.");
if (process.env.GSR_ENV === "production") refuse("Refusing production.");
const host = process.env.VERCEL_URL ?? process.env.GSR_PUBLIC_HOST ?? "";
if (host.includes("gsr.surf") && !host.includes("staging")) refuse("Refusing a non-staging host.");
if (process.env.GSR_DELETE_STAGING_ACCOUNT !== TARGET) {
  refuse("Set GSR_DELETE_STAGING_ACCOUNT=claude-audit4 to confirm the staging-only deletion.");
}

const prisma = new PrismaClient();
const user = await prisma.user.findFirst({
  where: {
    OR: [{ email: { contains: TARGET } }, { name: TARGET }, { athlete: { slug: TARGET } }],
  },
  select: { id: true, email: true, name: true },
});
if (!user) {
  console.log("claude-audit4 is not on this database.");
  process.exit(0);
}
if (/dobleque|brunopesca12|blequebleque/i.test(`${user.email} ${user.name}`)) {
  refuse("Refusing to delete a real account.");
}
await prisma.user.delete({ where: { id: user.id } });
console.log("Deleted the staging test account claude-audit4.");
await prisma.$disconnect();
