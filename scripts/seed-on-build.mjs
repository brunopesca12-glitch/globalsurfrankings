/**
 * Staging only. Runs `prisma db seed` during the Vercel build, after
 * scripts/migrate-if-safe.mjs, when all of these hold:
 *   VERCEL_ENV=preview, VERCEL_GIT_COMMIT_REF=staging, the target host listed in
 *   GSR_SEED_ALLOWED_HOSTS, GSR_SEED_ON_BUILD=1, and no URL on the production host.
 * Anything else is a no-op. The seed keeps its own guard (prisma/seed-guard.ts,
 * assertSeedAllowed): the database host must be in GSR_SEED_ALLOWED_HOSTS.
 * The seed wipes users, entries and the season, so GSR_SEED_ON_BUILD must be
 * removed after one successful run.
 * After the seed it writes one small private test file to the Blob store the
 * staging token addresses and prints only the store hostname. No URL with
 * credentials, no token and no password is printed.
 */
import { spawnSync } from "node:child_process";

const PRODUCTION_DB_HOST = "ep-broad-dust-au31jsy6";

function hostOf(raw) {
  try {
    return new URL(raw).hostname.trim().toLowerCase();
  } catch {
    return "";
  }
}

const target = process.env.PREVIEW_DATABASE_URL || process.env.DATABASE_URL || "";
const host = hostOf(target);
const allowed = (process.env.GSR_SEED_ALLOWED_HOSTS ?? "")
  .split(",")
  .map((item) => item.trim().toLowerCase())
  .filter(Boolean);

// Locks 1, 2 and 4: only a preview build of branch staging with the flag on.
// Any other build (production, PR previews) skips here and never fails.
const preview = process.env.VERCEL_ENV === "preview"; // lock 1
const staging = process.env.VERCEL_GIT_COMMIT_REF === "staging"; // lock 2
const seedOnBuild = process.env.GSR_SEED_ON_BUILD === "1"; // lock 4
if (!(preview && staging && seedOnBuild)) {
  console.log("seed-on-build: skipped (needs preview, branch staging and GSR_SEED_ON_BUILD=1).");
  process.exit(0);
}

// Lock 5: abort if any database URL points at the production host.
const productionHit = [process.env.DATABASE_URL, process.env.PREVIEW_DATABASE_URL, target].some((raw) =>
  hostOf(raw ?? "").includes(PRODUCTION_DB_HOST),
);
if (productionHit) {
  console.error("seed-on-build: refused, a database URL points at the production host.");
  process.exit(1);
}

// Lock 3: the target host must be listed in GSR_SEED_ALLOWED_HOSTS.
if (!host || !allowed.includes(host)) {
  console.error("seed-on-build: refused, the target host is not in GSR_SEED_ALLOWED_HOSTS.");
  process.exit(1);
}

console.log("seed-on-build: all 5 locks passed, seeding the staging database.");
const seed = spawnSync("npx", ["prisma", "db", "seed"], {
  stdio: "inherit",
  // NODE_ENV=development only in this child: Vercel builds every preview with
  // NODE_ENV=production, which the seed guard refuses. The guard still checks
  // VERCEL_ENV and GSR_SEED_ALLOWED_HOSTS (prisma/seed-guard.ts).
  env: { ...process.env, DATABASE_URL: target, NODE_ENV: "development" },
});
if (seed.status !== 0) {
  console.error("seed-on-build: seed failed.");
  process.exit(seed.status === null ? 1 : seed.status);
}

const token = process.env.STAGING_BLOB_READ_WRITE_TOKEN?.trim();
if (!token) {
  console.error("seed-on-build: STAGING_BLOB_READ_WRITE_TOKEN is missing; Blob test skipped.");
  process.exit(1);
}
const { put, head } = await import("@vercel/blob");
const sha = (process.env.VERCEL_GIT_COMMIT_SHA || "unknown").slice(0, 7);
const blob = await put(`staging-smoke/build-${sha}.txt`, `staging smoke ${new Date().toISOString()}\n`, {
  access: "private",
  token,
  addRandomSuffix: true,
  contentType: "text/plain",
});
const meta = await head(blob.url, { token });
console.log(`seed-on-build: blob test stored on ${new URL(blob.url).hostname} path ${blob.pathname} size ${meta.size}.`);
