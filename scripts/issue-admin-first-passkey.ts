/**
 * Issue a one-time staging token so the owner can enroll the first passkey
 * on an existing admin account. Prints the link once. Stores only a hash.
 * Refuses production. Does not sign anyone in and does not change roles.
 *
 *   DATABASE_URL=<staging> npx tsx scripts/issue-admin-first-passkey.ts --email bruno@gsr.surf
 */
import { prisma } from "../lib/db";
import { issueAdminFirstPasskeyEnrollment } from "../lib/admin-first-passkey";

const PRODUCTION_DB_HOST = "ep-broad-dust-au31jsy6";
const DEFAULT_ORIGIN = "https://staging.gsr.surf";

function hostOf(raw: string): string {
  try {
    return new URL(raw).hostname.trim().toLowerCase();
  } catch {
    return "";
  }
}

function argValue(flag: string): string {
  const index = process.argv.indexOf(flag);
  if (index < 0) return "";
  return String(process.argv[index + 1] ?? "").trim();
}

const url = process.env.DATABASE_URL ?? "";
const host = hostOf(url);
if (!host) {
  console.error("issue-admin-first-passkey: DATABASE_URL is missing.");
  process.exit(1);
}
if (host.includes(PRODUCTION_DB_HOST) || process.env.VERCEL_ENV === "production") {
  console.error("issue-admin-first-passkey: refused on production.");
  process.exit(1);
}

const email = argValue("--email").toLowerCase();
if (!email) {
  console.error("issue-admin-first-passkey: pass --email for the admin account.");
  process.exit(1);
}

const origin = (argValue("--origin") || DEFAULT_ORIGIN).replace(/\/$/, "");
if (!/^https:\/\/staging\.gsr\.surf$/.test(origin) && !/^http:\/\/localhost:\d+$/.test(origin)) {
  console.error("issue-admin-first-passkey: origin must be https://staging.gsr.surf or http://localhost:<port>.");
  process.exit(1);
}

async function main() {
  const issued = await issueAdminFirstPasskeyEnrollment(email);
  console.log("One-time admin passkey enrollment link. It expires in 15 minutes.");
  console.log(`${origin}/first-admin-passkey#${issued.token}`);
  console.log("Open it on that host, create the passkey, then sign in with Sign in with Passkey.");
  console.log("The link is single-use. Do not paste it into git, chat logs, or a ticket.");
}

main()
  .catch((error) => {
    console.error("issue-admin-first-passkey: failed.");
    console.error(error instanceof Error ? error.message : "unknown error");
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
