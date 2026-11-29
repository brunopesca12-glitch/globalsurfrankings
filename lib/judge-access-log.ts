import { createHmac } from "node:crypto";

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

/**
 * Server secret for the pseudonymous ids. GSR_JUDGE_ACCESS_HMAC_SECRET is optional;
 * AUTH_SECRET is the fallback. Production refuses to hash without one of them.
 * Do not put a real value in the repo.
 */
export function judgeAccessSecret(env: NodeJS.ProcessEnv = process.env): string {
  const dedicated = (env.GSR_JUDGE_ACCESS_HMAC_SECRET ?? "").trim();
  if (dedicated) return dedicated;
  const fallback = (env.AUTH_SECRET || env.NEXTAUTH_SECRET || "").trim();
  if (fallback) return fallback;
  if (env.VERCEL_ENV === "production" || env.NODE_ENV === "production") {
    throw new Error("GSR_JUDGE_ACCESS_HMAC_SECRET or AUTH_SECRET is required for the judge-access log.");
  }
  return "dev-judge-access-secret";
}

export function judgeAccessPseudonyms(judgeId: string, entryId: string, secret = judgeAccessSecret()): { judgeHash: string; entryHash: string } {
  return {
    judgeHash: createHmac("sha256", secret).update(`judge:${judgeId}`).digest("hex"),
    entryHash: createHmac("sha256", secret).update(`entry:${entryId}`).digest("hex"),
  };
}

export function judgeAccessPurgeAfter(createdAt: Date): Date {
  return new Date(createdAt.getTime() + JUDGE_ACCESS_RETENTION_MS);
}

export function judgeAccessLogData(judgeId: string, entryId: string, now = new Date(), secret = judgeAccessSecret()) {
  const ids = judgeAccessPseudonyms(judgeId, entryId, secret);
  return {
    userId: judgeId,
    entryId,
    judgeHash: ids.judgeHash,
    entryHash: ids.entryHash,
    createdAt: now,
    purgeAfter: judgeAccessPurgeAfter(now),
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
