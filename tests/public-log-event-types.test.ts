import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { EVENT_TYPES, REQUIRED_MEMBERS, EventContentError } from "@/lib/public-log/event-types";
import { prepareEvent } from "@/lib/public-log/append";
import { sha256HexOf } from "@/lib/public-log/hash";

/** One valid content per Art. 50 type (Pacote nº 4 Apêndice A). */
export function sampleContent(type: (typeof EVENT_TYPES)[number]): Record<string, unknown> {
  const content: Record<string, unknown> = {};
  for (const key of REQUIRED_MEMBERS[type]) content[key] = `${type}-${key}`;
  return content;
}

describe("event types are exactly Apêndice A (Art. 50) — Pacote nº 4 instr. 1", () => {
  it("the migration enum, the Prisma enum and the code list are the same 19 types", () => {
    const migration = readFileSync(path.resolve(__dirname, "../prisma/migrations/20261211150000_public_log/migration.sql"), "utf8");
    const enumSql = migration.match(/CREATE TYPE "PublicLogEventType" AS ENUM \(([^)]*)\)/)![1]!;
    const added = readFileSync(path.resolve(__dirname, "../prisma/migrations/20261212190000_public_log_anchor_event_type/migration.sql"), "utf8");
    const fromSql = [
      ...[...enumSql.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]),
      ...[...added.matchAll(/ADD VALUE (?:IF NOT EXISTS )?'([a-z_]+)'/g)].map((m) => m[1]),
    ];
    const schema = readFileSync(path.resolve(__dirname, "../prisma/schema.prisma"), "utf8");
    const enumPrisma = schema.match(/enum PublicLogEventType \{([^}]*)\}/)![1]!;
    const fromPrisma = enumPrisma.split("\n").map((line) => line.trim()).filter((line) => /^[a-z_]+$/.test(line));
    expect(fromSql).toEqual([...EVENT_TYPES]);
    expect(fromPrisma).toEqual([...EVENT_TYPES]);
    expect(EVENT_TYPES).toHaveLength(19);
  });

  for (const type of EVENT_TYPES) {
    it(`case for "${type}": canonical content, content hash, required members enforced`, () => {
      const event = prepareEvent(type, sampleContent(type));
      expect(event.type).toBe(type);
      expect(event.contentHash).toBe(sha256HexOf(event.content));
      const missing = sampleContent(type);
      delete missing[REQUIRED_MEMBERS[type][0]!];
      expect(() => prepareEvent(type, missing)).toThrow(EventContentError);
    });
  }

  it("the stamp (anchor) event carries block, block hash, chain and transaction, and nothing personal", () => {
    expect(EVENT_TYPES).toContain("anchor");
    const content = { blockN: 7, blockHash: "a".repeat(64), chainId: 11155111, txHash: `0x${"b".repeat(64)}` };
    const event = prepareEvent("anchor", content);
    expect(event.type).toBe("anchor");
    for (const member of ["blockN", "blockHash", "chainId", "txHash"]) {
      const missing: Record<string, unknown> = { ...content };
      delete missing[member];
      expect(() => prepareEvent("anchor", missing)).toThrow(EventContentError);
    }
    expect(() => prepareEvent("anchor", { ...content, email: "x@example.com" })).toThrow(EventContentError);
  });

  it("refuses a type outside Art. 50 and personal fields", () => {
    expect(() => prepareEvent("vote" as never, { a: 1 })).toThrow(EventContentError);
    expect(() => prepareEvent("penalty", { stage: "report", case: "c1", email: "x@example.com" })).toThrow(EventContentError);
    expect(() => prepareEvent("decision", { case: "c1", decision: { by: { userId: "u" } } })).toThrow(EventContentError);
  });
});
