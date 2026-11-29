import { createHash, createHmac } from "node:crypto";
import { judgeAccessPurgeAfter, judgeAccessWindowStart } from "@/lib/judge-access-policy";

/** One opaque ref. No name, email, or raw entry id. */
export function minorVideoRefusalLog(entryId: string): string {
  const ref = createHash("sha256").update(`minor-video:${entryId}`).digest("hex").slice(0, 16);
  return `GSR_JUDGE_ACCESS_HMAC_SECRET is missing. Minor video refused. ref=${ref}`;
}

export function judgeAccessPseudonyms(judgeId: string, entryId: string, secret: string): { judgeHash: string; entryHash: string } {
  return {
    judgeHash: createHmac("sha256", secret).update(`judge:${judgeId}`).digest("hex"),
    entryHash: createHmac("sha256", secret).update(`entry:${entryId}`).digest("hex"),
  };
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
