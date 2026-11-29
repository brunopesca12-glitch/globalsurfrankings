import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  judgeAccessDueForDeletion,
  judgeAccessLogData,
  judgeAccessPurgeAfter,
  minimizeJudgeAccess,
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
    expect(en).toContain("five years and then delete it");
    expect(pt).toContain("a conta do juiz, o envio e a hora");
    expect(pt).toContain("art. 7º, VI e IX");
    expect(pt).toContain("art. 14 da LGPD");
    expect(pt).toContain("cinco anos e depois o apagamos");
  });

  it("stores the foreign keys with ON DELETE SET NULL", () => {
    const sql = readFileSync("prisma/migrations/20261130033000_judge_access_minimize/migration.sql", "utf8");
    expect(sql).toContain("ON DELETE SET NULL");
    expect(sql).not.toContain("ON DELETE CASCADE");
    expect(sql).not.toMatch(/UPDATE\s+"JudgeMinorVideoAccess"/i);
  });
});
