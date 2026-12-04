/**
 * Staging-only QA locks. Mirrors scripts/seed-on-build.mjs.
 * Every lock must hold, or the staging QA page answers 404.
 * This file lives only on branch staging and never goes into a PR to main.
 */
export const PRODUCTION_DB_HOST = "ep-broad-dust-au31jsy6";

function hostOf(raw: string | undefined): string {
  try {
    return new URL(raw ?? "").hostname.trim().toLowerCase();
  } catch {
    return "";
  }
}

export function stagingQaOpen(env: Record<string, string | undefined> = process.env): boolean {
  const host = hostOf(env.DATABASE_URL);
  const allowed = (env.GSR_SEED_ALLOWED_HOSTS ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  const preview = env.VERCEL_ENV === "preview"; // lock 1
  const staging = env.VERCEL_GIT_COMMIT_REF === "staging"; // lock 2
  const hostAllowed = host !== "" && allowed.includes(host); // lock 3
  const notProduction = ![env.DATABASE_URL, env.PREVIEW_DATABASE_URL].some((raw) =>
    hostOf(raw).includes(PRODUCTION_DB_HOST),
  ); // lock 4
  return preview && staging && hostAllowed && notProduction;
}

export type GuardianLinkEligibility = "eligible" | "signed-out" | "not-pending" | "no-guardian";

/** Only the signed-in account itself, only while it waits for a guardian that exists. */
export function guardianLinkEligibility(
  account: { accountStatus: string; hasGuardian: boolean } | null,
): GuardianLinkEligibility {
  if (!account) return "signed-out";
  if (account.accountStatus !== "PENDING_GUARDIAN") return "not-pending";
  if (!account.hasGuardian) return "no-guardian";
  return "eligible";
}

export const STAGING_GUARDIAN_BANNER = "Staging only — substitui o e-mail ao responsável";
