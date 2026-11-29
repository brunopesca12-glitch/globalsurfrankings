import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  JUDGE_ACCESS_DEDUP_MS,
  judgeAccessDueForDeletion,
  judgeAccessLogData,
  judgeAccessPurgeAfter,
  judgeAccessSecret,
  minimizeJudgeAccess,
  minorVideoMayBeServed,
  shouldRecordJudgeAccess,
  type JudgeAccessRow,
} from "@/lib/judge-access-log";

const now = new Date("2026-11-29T15:00:00.000Z");
const secret = "test-judge-access-secret";

function row(): JudgeAccessRow {
  const data = judgeAccessLogData("judge-1", "entry-1", now, secret);
  return { id: "log-1", ...data };
}

describe("judge access log retention", () => {
  it("keeps a minimized row when the judge account is deleted", () => {
    const kept = minimizeJudgeAccess(row(), "judge");
    expect(kept.id).toBe("log-1");
    expect(kept.userId).toBeNull();
    expect(kept.entryId).toBe("entry-1");
    expect(kept.judgeHash).toBe(row().judgeHash);
    expect(kept.entryHash).toBe(row().entryHash);
    expect(kept.createdAt).toEqual(now);
  });

  it("keeps a minimized row when the entry is deleted", () => {
    const kept = minimizeJudgeAccess(row(), "entry");
    expect(kept.id).toBe("log-1");
    expect(kept.entryId).toBeNull();
    expect(kept.userId).toBe("judge-1");
    expect(kept.judgeHash).toHaveLength(64);
    expect(kept.entryHash).toHaveLength(64);
  });

  it("removes rows older than five years and keeps newer ones", () => {
    const fresh = row();
    const expired: JudgeAccessRow = {
      ...row(),
      id: "old",
      createdAt: new Date("2020-01-01T00:00:00.000Z"),
      purgeAfter: new Date("2025-01-01T00:00:00.000Z"),
    };
    const due = judgeAccessDueForDeletion([fresh, expired], now);
    expect(due.map((item) => item.id)).toEqual(["old"]);
    expect(judgeAccessPurgeAfter(now).toISOString().slice(0, 4)).toBe("2031");
  });

  it("states the log, its purpose, and the five-year retention on both privacy pages", () => {
    const en = readFileSync("app/privacy/page.tsx", "utf8");
    const pt = readFileSync("components/pt/Pages.tsx", "utf8");
    expect(en).toContain("the entry, and the time");
    expect(en).toContain("judge&apos;s account");
    expect(en).toContain("LGPD art. 7, VI and IX, and art. 14");
    expect(en).toContain("the link to the minor is removed");
    expect(en).toContain("pseudonymous identifier of the entry, the judge and the time");
    expect(en).toContain("the judge remains only as a pseudonymous identifier");
    expect(en).toContain("deleted after 5 years");
    expect(pt).toContain("a conta do juiz, o envio e a hora");
    expect(pt).toContain("art. 7º, VI e IX");
    expect(pt).toContain("art. 14 da LGPD");
    expect(pt).toContain("cinco anos e depois apagado");
    expect(pt).toContain("o vínculo com o menor é removido");
    expect(pt).toContain("identificador pseudônimo do envio, o juiz e a hora");
    expect(pt).toContain("o juiz permanece só como um identificador pseudônimo");
    expect(pt).toContain("apagado depois de 5 anos");
  });

  it("logs one row per judge and entry inside 30 minutes", () => {
    expect(JUDGE_ACCESS_DEDUP_MS).toBe(30 * 60 * 1000);
    const latest = new Date("2026-11-29T15:00:00.000Z");
    expect(shouldRecordJudgeAccess(null, latest)).toBe(true);
    expect(shouldRecordJudgeAccess(new Date(latest.getTime() - 29 * 60 * 1000), latest)).toBe(false);
    expect(shouldRecordJudgeAccess(new Date(latest.getTime() - 30 * 60 * 1000), latest)).toBe(true);
  });

  it("fails closed in production without the dedicated HMAC secret", () => {
    expect(
      judgeAccessSecret({ NODE_ENV: "production", VERCEL_ENV: "production", AUTH_SECRET: "fallback", NEXTAUTH_SECRET: "other" }),
    ).toBeNull();
    expect(minorVideoMayBeServed(null)).toBe(false);
    expect(judgeAccessSecret({ NODE_ENV: "production", GSR_JUDGE_ACCESS_HMAC_SECRET: "dedicated" })).toBe("dedicated");
    expect(judgeAccessSecret({ NODE_ENV: "test", AUTH_SECRET: "dev-secret" })).toBe("dev-secret");
    expect(judgeAccessSecret({ NODE_ENV: "development" })).toBe("dev-judge-access-secret");
  });

  it("stores the foreign keys with ON DELETE SET NULL", () => {
    const sql = readFileSync("prisma/migrations/20261130033000_judge_access_minimize/migration.sql", "utf8");
    expect(sql).toContain("ON DELETE SET NULL");
    expect(sql).not.toContain("ON DELETE CASCADE");
    expect(sql).not.toMatch(/UPDATE\s+"JudgeMinorVideoAccess"/i);
  });
});
