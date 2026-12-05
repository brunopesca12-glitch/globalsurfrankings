#!/usr/bin/env node
/**
 * STAGING-ONLY QA helper. It stands in for the guardian email, which staging does not send.
 *
 *   AUTH_SECRET=... DATABASE_URL=... node scripts/qa/guardian-link.mjs <surfer-email> --link accept|manage [--pt]
 *
 * It prints one guardian link (/guardian/accept or /guardian/manage) for a minor's test account,
 * on stdout, and nothing else. "manage" is the link that revokes consent.
 *
 * Locks (all must hold, otherwise it exits before it opens any connection):
 *   - DATABASE_URL's HOST must be the staging Neon endpoint (STAGING_DB_HOST_PREFIX, project
 *     jolly-haze-13656434). Anything else, including production, a missing or unparsable URL, or
 *     a lookalike host, is refused. The URL itself is never printed.
 *   - VERCEL_ENV=production is refused.
 *   - AUTH_SECRET must be set. There is no development fallback here.
 *   - The account must have a guardian on file (a minor's account). ana-luz is refused.
 *     "accept" also needs the account to be waiting for its guardian (PENDING_GUARDIAN).
 *
 * It is not imported by the app and is not part of the Next build: nothing under app/, lib/ or
 * components/ references it. It writes one GuardianToken row (the hash only), like the guardian
 * email does. The token format matches lib/guardian.ts issueGuardianToken (tests/guardian-link-script.test.ts).
 */
import { createHmac, randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";

/** Neon endpoint of the staging database (jolly-haze-13656434), with or without the pooler suffix. */
export const STAGING_DB_HOST_PREFIX = "ep-orange-dew-b6z9j578";
export const STAGING_ORIGIN = "https://staging.gsr.surf";
export const LINK_TTL_MS = 2 * 60 * 60 * 1000;
const HOST = new RegExp(`^${STAGING_DB_HOST_PREFIX}(-pooler)?\\.[a-z0-9.-]+\\.neon\\.tech$`);

/**
 * Throws unless the URL's host is the staging database. Fails closed. The message never carries the URL.
 * @param {string | undefined} databaseUrl
 * @param {Record<string, string | undefined>} [env]
 */
export function assertStagingDatabase(databaseUrl, env = process.env) {
  if (env.VERCEL_ENV === "production") throw new Error("Refused: this is a production environment.");
  if (!databaseUrl || typeof databaseUrl !== "string") throw new Error("Refused: DATABASE_URL is not set.");
  let host = "";
  try {
    host = new URL(databaseUrl).hostname.toLowerCase();
  } catch {
    throw new Error("Refused: DATABASE_URL could not be read.");
  }
  if (!HOST.test(host)) throw new Error("Refused: DATABASE_URL is not the staging database.");
}

function hashToken(token) {
  return createHmac("sha256", "gsr-guardian-token").update(token).digest("hex");
}

/** Same token as lib/guardian.ts issueGuardianToken: base64url(payload).hmac, stored as a hash only. */
export function signGuardianToken({ userId, purpose, secret, now = new Date(), ttlMs = LINK_TTL_MS }) {
  const payload = { purpose, userId, exp: now.getTime() + ttlMs, nonce: randomBytes(16).toString("base64url") };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  const token = `${body}.${sig}`;
  return { token, tokenHash: hashToken(token), expiresAt: new Date(payload.exp) };
}

/**
 * Looks the account up, checks it is a minor's QA account, stores the token hash, returns the URL.
 * `prisma` is any client for the database that assertStagingDatabase accepted.
 */
export async function mintGuardianLink({ prisma, email, kind, secret, pt = false, now = new Date() }) {
  if (kind !== "accept" && kind !== "manage") throw new Error("Use --link accept or --link manage.");
  if (!secret) throw new Error("Refused: AUTH_SECRET is not set.");
  const user = await prisma.user.findUnique({
    where: { email: String(email).trim().toLowerCase() },
    select: { id: true, accountStatus: true, guardian: { select: { id: true } }, athlete: { select: { slug: true } } },
  });
  if (!user) throw new Error("No account with that email.");
  if (!user.guardian) throw new Error("Refused: that account has no guardian on file.");
  if (user.athlete?.slug === "ana-luz") throw new Error("Refused: that account is not for QA.");
  if (kind === "accept" && user.accountStatus !== "PENDING_GUARDIAN") {
    throw new Error("That account is not waiting for its guardian. Use --link manage.");
  }
  const purpose = kind === "accept" ? "ACCEPT" : "MANAGE";
  const issued = signGuardianToken({ userId: user.id, purpose, secret, now });
  await prisma.guardianToken.create({
    data: { userId: user.id, purpose, tokenHash: issued.tokenHash, expiresAt: issued.expiresAt },
  });
  return `${STAGING_ORIGIN}${pt ? "/pt" : ""}/guardian/${kind}?token=${encodeURIComponent(issued.token)}`;
}

export function parseArgs(argv) {
  const email = argv.find((arg) => !arg.startsWith("--"));
  const at = argv.indexOf("--link");
  const kind = at >= 0 ? argv[at + 1] : undefined;
  return { email, kind, pt: argv.includes("--pt") };
}

async function main() {
  const { email, kind, pt } = parseArgs(process.argv.slice(2));
  if (!email || !kind) {
    console.error("Usage: node scripts/qa/guardian-link.mjs <surfer-email> --link accept|manage [--pt]");
    process.exitCode = 2;
    return;
  }
  assertStagingDatabase(process.env.DATABASE_URL);
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  try {
    console.log(await mintGuardianLink({ prisma, email, kind, secret: (process.env.AUTH_SECRET ?? "").trim(), pt }));
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : "Failed.");
    process.exitCode = 1;
  });
}
