import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { judgeAccessLogData, minorVideoRefusalLog } from "@/lib/judge-access-hmac";
import {
  JUDGE_ACCESS_DEDUP_MS,
  judgeAccessDueForDeletion,
  judgeAccessPurgeAfter,
  judgeAccessSecret,
  judgeAccessStartupWarning,
  judgeAccessWindowStart,
  minimizeJudgeAccess,
  minorVideoMayBeServed,
  minorVideoUnavailableMessage,
  shouldRecordJudgeAccess,
  type JudgeAccessRow,
} from "@/lib/judge-access-policy";
import { GUARDIAN_VIDEO_LICENSE_VERSION, guardianManageNotice, renewalConsentFields } from "@/lib/guardian";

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

  it("requires the HMAC key and buckets the row", () => {
    expect(() => judgeAccessLogData("judge-1", "entry-1", now, "")).toThrow(/GSR_JUDGE_ACCESS_HMAC_SECRET/);
    expect(() => judgeAccessLogData("judge-1", "entry-1", now, "   ")).toThrow(/GSR_JUDGE_ACCESS_HMAC_SECRET/);
    const start = judgeAccessWindowStart(new Date("2026-11-29T15:17:00.000Z"));
    expect(start.toISOString()).toBe("2026-11-29T15:00:00.000Z");
    expect(judgeAccessLogData("judge-1", "entry-1", now, secret).windowStart.toISOString()).toBe(judgeAccessWindowStart(now).toISOString());
    const sql = readFileSync("prisma/migrations/20261130060000_judge_access_window/migration.sql", "utf8");
    expect(sql).toContain("CREATE UNIQUE INDEX");
    expect(sql).not.toMatch(/UPDATE\s+"JudgeMinorVideoAccess"/i);
    expect(readFileSync("lib/judge-access-policy.ts", "utf8")).not.toContain("node:crypto");
    expect(readFileSync("lib/judge-access-log.ts", "utf8")).toContain('import "server-only"');
    expect(readFileSync("instrumentation.ts", "utf8")).not.toContain("judge-access-hmac");
    expect(readFileSync("middleware.ts", "utf8")).not.toContain("judge-access");
    expect(readFileSync("app/judge/ballot/page.tsx", "utf8")).not.toContain("judge-access-hmac");
    expect(readFileSync("app/judge/ballot/page.tsx", "utf8")).not.toContain("judge-access-log");
  });

  it("warns in production and refuses a minor video without minor data in the log", () => {
    expect(judgeAccessStartupWarning({ NODE_ENV: "production", VERCEL_ENV: "preview" })).toBeNull();
    expect(judgeAccessStartupWarning({ NODE_ENV: "production", VERCEL_ENV: "production", GSR_JUDGE_ACCESS_HMAC_SECRET: "set" })).toBeNull();
    expect(judgeAccessStartupWarning({ NODE_ENV: "production", VERCEL_ENV: "production" })).toContain("GSR_JUDGE_ACCESS_HMAC_SECRET is missing");
    const entryId = "entry-cuid-that-must-stay-out-of-the-log";
    const line = minorVideoRefusalLog(entryId);
    expect(line).not.toContain(entryId);
    expect(line).not.toContain("@");
    expect(line).toContain("ref=");
    expect(minorVideoUnavailableMessage("en")).toBe("This video is temporarily unavailable.");
    expect(minorVideoUnavailableMessage("pt")).toBe("Este vídeo está temporariamente indisponível.");
    expect(guardianManageNotice({ revokedAt: new Date(), licenseVersion: "2026-11-29" })).toBe("revoked");
    expect(guardianManageNotice({ revokedAt: null, licenseVersion: "2026-11-29" })).toBe("renew");
    expect(guardianManageNotice({ revokedAt: null, licenseVersion: GUARDIAN_VIDEO_LICENSE_VERSION })).toBe("current");
    expect(guardianManageNotice({ revokedAt: null, licenseVersion: "old" })).toBe("renew");
    const renewed = renewalConsentFields("pt");
    expect(renewed.licenseText).toContain("só no julgamento");
    expect(renewed.choices).toContain(renewed.licenseText);
    expect(renewed.choices).toContain("inclusive da Maior Onda Remada");
    expect(renewed.shownText).toBe(renewed.choices);
    expect(renewed.licenseVersion).toBe("2026-12-04");
    expect(renewed.consentLocale).toBe("pt");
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
