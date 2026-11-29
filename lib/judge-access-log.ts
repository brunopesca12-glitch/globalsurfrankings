import { createHash, createHmac } from "node:crypto";

/** Five years, then the audit row is deleted. Matches the guardian consent period. */
export const JUDGE_ACCESS_RETENTION_MS = 5 * 365.25 * 24 * 60 * 60 * 1000;

export type JudgeAccessRow = {
  id: string;
  userId: string | null;
  entryId: string | null;
  judgeHash: string;
  entryHash: string;
  createdAt: Date;
  purgeAfter: Date | null;
};

/** One row per judge and entry inside this window. Range requests must not multiply the log. */
export const JUDGE_ACCESS_DEDUP_MS = 30 * 60 * 1000;

export function shouldRecordJudgeAccess(latest: Date | null, now = new Date()): boolean {
  if (!latest) return true;
  return now.getTime() - latest.getTime() >= JUDGE_ACCESS_DEDUP_MS;
}

/** Epoch-aligned bucket. The unique key is judge + entry + this instant. */
export function judgeAccessWindowStart(now: Date, windowMs = JUDGE_ACCESS_DEDUP_MS): Date {
  return new Date(Math.floor(now.getTime() / windowMs) * windowMs);
}

/**
 * Loud only for a production deployment. Preview and local builds leave the variable unset
 * and must still build. The video route stays closed either way.
 */
export function judgeAccessStartupWarning(env: NodeJS.ProcessEnv = process.env): string | null {
  if (env.VERCEL_ENV !== "production") return null;
  if ((env.GSR_JUDGE_ACCESS_HMAC_SECRET ?? "").trim()) return null;
  return "GSR_JUDGE_ACCESS_HMAC_SECRET is missing in production. Minor videos are not served.";
}

export function minorVideoUnavailableMessage(locale: "en" | "pt"): string {
  return locale === "pt" ? "Este vídeo está temporariamente indisponível." : "This video is temporarily unavailable.";
}

/** One opaque ref. No name, email, or raw entry id. */
export function minorVideoRefusalLog(entryId: string): string {
  const ref = createHash("sha256").update(`minor-video:${entryId}`).digest("hex").slice(0, 16);
  return `GSR_JUDGE_ACCESS_HMAC_SECRET is missing. Minor video refused. ref=${ref}`;
}

/**
 * Production requires GSR_JUDGE_ACCESS_HMAC_SECRET and never falls back to AUTH_SECRET.
 * Dev and test may use AUTH_SECRET, then a local placeholder.
 * Null means do not log and do not serve the minor's video.
 */
export function judgeAccessSecret(env: NodeJS.ProcessEnv = process.env): string | null {
  const dedicated = (env.GSR_JUDGE_ACCESS_HMAC_SECRET ?? "").trim();
  if (dedicated) return dedicated;
  const production = env.VERCEL_ENV === "production" || env.NODE_ENV === "production";
  if (production) return null;
  const fallback = (env.AUTH_SECRET || env.NEXTAUTH_SECRET || "").trim();
  if (fallback) return fallback;
  return "dev-judge-access-secret";
}

export function minorVideoMayBeServed(secret: string | null): boolean {
  return secret !== null;
}

export function judgeAccessPseudonyms(judgeId: string, entryId: string, secret: string): { judgeHash: string; entryHash: string } {
  return {
    judgeHash: createHmac("sha256", secret).update(`judge:${judgeId}`).digest("hex"),
    entryHash: createHmac("sha256", secret).update(`entry:${entryId}`).digest("hex"),
  };
}

export function judgeAccessPurgeAfter(createdAt: Date): Date {
  return new Date(createdAt.getTime() + JUDGE_ACCESS_RETENTION_MS);
}

export function judgeAccessLogData(judgeId: string, entryId: string, now: Date, secret: string) {
  const key = secret.trim();
  if (!key) throw new Error("GSR_JUDGE_ACCESS_HMAC_SECRET is required to write the judge-access log.");
  const ids = judgeAccessPseudonyms(judgeId, entryId, key);
  return {
    userId: judgeId,
    entryId,
    judgeHash: ids.judgeHash,
    entryHash: ids.entryHash,
    createdAt: now,
    purgeAfter: judgeAccessPurgeAfter(now),
    windowStart: judgeAccessWindowStart(now),
  };
}

/** What remains after the database sets the foreign key to null. The hashes stay. */
export function minimizeJudgeAccess(row: JudgeAccessRow, deleted: "judge" | "entry"): JudgeAccessRow {
  if (deleted === "judge") return { ...row, userId: null };
  return { ...row, entryId: null };
}

export function judgeAccessExpired(row: Pick<JudgeAccessRow, "createdAt" | "purgeAfter">, now: Date): boolean {
  const due = row.purgeAfter ?? judgeAccessPurgeAfter(row.createdAt);
  return due.getTime() <= now.getTime();
}

export function judgeAccessDueForDeletion<T extends Pick<JudgeAccessRow, "createdAt" | "purgeAfter">>(rows: readonly T[], now: Date): T[] {
  return rows.filter((row) => judgeAccessExpired(row, now));
}

/** Null when the secret is missing, an id is gone, or both hashes are already stored. */
export function hashBackfillPatch(
  row: { userId: string | null; entryId: string | null; judgeHash: string | null; entryHash: string | null },
  secret: string,
): { judgeHash: string; entryHash: string } | null {
  const key = secret.trim();
  if (!key || !row.userId || !row.entryId) return null;
  if (row.judgeHash && row.entryHash) return null;
  const ids = judgeAccessPseudonyms(row.userId, row.entryId, key);
  return { judgeHash: row.judgeHash ?? ids.judgeHash, entryHash: row.entryHash ?? ids.entryHash };
}
