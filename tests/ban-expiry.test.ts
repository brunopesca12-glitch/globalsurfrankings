import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BAN_DURATION_YEARS,
  activeBanMessage,
  addCalendarYears,
  banExpiresAt,
  banMessage,
  banWriteData,
  formatBanEnd,
  isBanActive,
  judgingOnHold,
} from "@/lib/ban";

describe("one-year ban expiry", () => {
  it("sets bannedUntil to bannedAt plus one calendar year", () => {
    const bannedAt = new Date("2026-12-04T23:08:00.000Z");
    const written = banWriteData(bannedAt, "false declaration");
    expect(BAN_DURATION_YEARS).toBe(1);
    expect(written.bannedAt).toEqual(bannedAt);
    expect(written.bannedUntil).toEqual(new Date("2027-12-04T23:08:00.000Z"));
    expect(written.banReason).toBe("false declaration");
    expect(written.suspendedAt).toBeNull();
  });

  it("treats a stored bannedUntil as the end, including when it differs from bannedAt plus one year", () => {
    const user = {
      bannedAt: new Date("2026-01-01T00:00:00.000Z"),
      bannedUntil: new Date("2026-06-01T00:00:00.000Z"),
    };
    expect(banExpiresAt(user)).toEqual(user.bannedUntil);
  });

  it("treats a legacy row with bannedAt and no bannedUntil as bannedAt plus one year, without needing a write", () => {
    const bannedAt = new Date("2026-03-15T12:00:00.000Z");
    expect(banExpiresAt({ bannedAt, bannedUntil: null })).toEqual(new Date("2027-03-15T12:00:00.000Z"));
  });

  it("is not a ban when bannedAt is empty, even if bannedUntil was set by mistake", () => {
    expect(banExpiresAt({ bannedAt: null, bannedUntil: new Date("2027-01-01T00:00:00.000Z") })).toBeNull();
    expect(isBanActive({ bannedAt: null, bannedUntil: new Date("2027-01-01T00:00:00.000Z") })).toBe(false);
  });

  it("is active before the end and inactive at or after the end instant", () => {
    const bannedAt = new Date("2026-12-04T23:08:00.000Z");
    const bannedUntil = addCalendarYears(bannedAt, 1);
    const user = { bannedAt, bannedUntil };
    expect(isBanActive(user, new Date("2026-12-04T23:08:00.000Z"))).toBe(true);
    expect(isBanActive(user, new Date("2027-12-04T23:07:59.999Z"))).toBe(true);
    expect(isBanActive(user, bannedUntil)).toBe(false);
    expect(isBanActive(user, new Date("2027-12-04T23:08:00.001Z"))).toBe(false);
  });

  it("lets a legacy row expire one year after bannedAt", () => {
    const bannedAt = new Date("2025-11-01T00:00:00.000Z");
    const user = { bannedAt, bannedUntil: null };
    expect(isBanActive(user, new Date("2026-10-31T23:59:59.999Z"))).toBe(true);
    expect(isBanActive(user, new Date("2026-11-01T00:00:00.000Z"))).toBe(false);
  });

  it("maps 29 February to 1 March in a non-leap destination year", () => {
    expect(addCalendarYears(new Date("2028-02-29T12:00:00.000Z"), 1)).toEqual(new Date("2029-03-01T12:00:00.000Z"));
  });

  it("prints the end date in UTC−03, not as a closed account", () => {
    // 2027-12-05T02:08:00.000Z is 2027-12-04, 23:08 UTC−03 — the calendar day changes.
    const until = new Date("2027-12-05T02:08:00.000Z");
    expect(formatBanEnd(until, "en")).toBe("4 December 2027, 23:08 UTC−03");
    expect(formatBanEnd(until, "pt")).toBe("4 de dezembro de 2027, 23:08 (UTC−03)");
    expect(banMessage("en", until)).toBe("This account is banned until 4 December 2027, 23:08 UTC−03.");
    expect(banMessage("pt", until)).toBe("Esta conta está banida até 4 de dezembro de 2027, 23:08 (UTC−03).");
    expect(banMessage("en", until)).not.toMatch(/closed|Brasília|Brasilia|São Paulo time/i);
    expect(banMessage("pt", until)).not.toMatch(/encerrada|horário de Brasília|Brasília/i);
  });

  it("returns no message once the ban has ended", () => {
    const user = {
      bannedAt: new Date("2026-01-01T00:00:00.000Z"),
      bannedUntil: new Date("2027-01-01T00:00:00.000Z"),
    };
    expect(activeBanMessage(user, "en", new Date("2027-01-01T00:00:00.000Z"))).toBeNull();
    expect(activeBanMessage(user, "en", new Date("2026-06-01T00:00:00.000Z"))).toBe(
      "This account is banned until 31 December 2026, 21:00 UTC−03.",
    );
  });

  it("judgingOnHold: active ban or suspension holds; an expired ban does not", () => {
    const bannedAt = new Date("2026-01-01T00:00:00.000Z");
    const bannedUntil = new Date("2027-01-01T00:00:00.000Z");
    const now = new Date("2027-06-01T00:00:00.000Z");
    expect(judgingOnHold({ bannedAt, bannedUntil, suspendedAt: null }, new Date("2026-06-01T00:00:00.000Z"))).toBe(true);
    expect(judgingOnHold({ bannedAt, bannedUntil, suspendedAt: null }, now)).toBe(false);
    expect(judgingOnHold({ bannedAt, bannedUntil, suspendedAt: new Date("2027-05-01T00:00:00.000Z") }, now)).toBe(true);
    expect(judgingOnHold({ bannedAt: null, bannedUntil: null, suspendedAt: null }, now)).toBe(false);
  });

  it("wires conduct, login, entry, and judge screens to the expiry helper", () => {
    const conduct = readFileSync("app/actions/conduct.ts", "utf8");
    const auth = readFileSync("app/actions/auth.ts", "utf8");
    const entry = readFileSync("app/actions/entry.ts", "utf8");
    const layout = readFileSync("app/judge/layout.tsx", "utf8");
    const defense = readFileSync("app/account/defense/page.tsx", "utf8");
    const ballot = readFileSync("app/judge/ballot/page.tsx", "utf8");
    const judgeHome = readFileSync("app/judge/page.tsx", "utf8");
    const migration = readFileSync("prisma/migrations/20261204223000_banned_until/migration.sql", "utf8");
    const schema = readFileSync("prisma/schema.prisma", "utf8");
    expect(conduct).toContain("banWriteData");
    expect(conduct).not.toMatch(/data: \{ bannedAt: new Date\(\)/);
    expect(auth).toContain("activeBanMessage");
    expect(auth).not.toContain("This account is closed.");
    expect(entry).toContain("activeBanMessage");
    expect(entry).not.toContain("This account is closed.");
    expect(layout).toContain("isBanActive");
    expect(defense).toContain("isBanActive");
    expect(ballot).toContain("judgingOnHold(account)");
    expect(ballot).not.toMatch(/account\.bannedAt \|\|/);
    expect(judgeHome).toContain("activeBanMessage(user, locale)");
    expect(judgeHome).not.toMatch(/if \(user\.bannedAt\)/);
    expect(schema).toContain("bannedUntil");
    expect(migration).toContain('ADD COLUMN "bannedUntil" TIMESTAMP(3)');
    expect(migration).not.toMatch(/DROP |RENAME /i);
    expect(migration).toContain("DO NOT RUN in this migration");
  });
});
