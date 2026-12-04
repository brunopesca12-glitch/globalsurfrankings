/**
 * Staging only. Runs `prisma db seed` during the Vercel build, after
 * scripts/migrate-if-safe.mjs, when all of these hold:
 *   VERCEL_ENV=preview, VERCEL_GIT_COMMIT_REF=staging, GSR_SEED_ON_BUILD=1.
 * Anything else is a no-op. The seed keeps its own guard (prisma/seed-guard.ts,
 * assertSeedAllowed): the database host must be in GSR_SEED_ALLOWED_HOSTS.
 * The seed wipes users, entries and the season, so GSR_SEED_ON_BUILD must be
 * removed after one successful run.
 * After the seed it writes one small private test file to the Blob store the
 * staging token addresses and prints only the store hostname. No URL with
 * credentials, no token and no password is printed.
 */
import { spawnSync } from "node:child_process";

const on =
  process.env.VERCEL_ENV === "preview" &&
  process.env.VERCEL_GIT_COMMIT_REF === "staging" &&
  process.env.GSR_SEED_ON_BUILD === "1";

if (!on) {
  console.log("seed-on-build: skipped (needs preview, branch staging and GSR_SEED_ON_BUILD=1).");
  process.exit(0);
}

const target = process.env.PREVIEW_DATABASE_URL || process.env.DATABASE_URL || "";
let host = "";
try {
  host = new URL(target).hostname;
} catch {
  console.error("seed-on-build: no usable database URL.");
  process.exit(1);
}
console.log(`seed-on-build: seeding host ${host}.`);
const seed = spawnSync("npx", ["prisma", "db", "seed"], {
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: target },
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
