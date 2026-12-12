import { afterAll, describe, expect, it } from "vitest";
import { Prisma, PrismaClient } from "@prisma/client";
import { EVENT_TYPES, REQUIRED_MEMBERS } from "@/lib/public-log/event-types";
import { appendEvent, appendEvents } from "@/lib/public-log/append";

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient({ log: [{ emit: "event", level: "query" }] }) : null;
const marker = `append-db-${Date.now()}`;

function sample(type: (typeof EVENT_TYPES)[number]): Record<string, unknown> {
  const content: Record<string, unknown> = { marker };
  for (const key of REQUIRED_MEMBERS[type]) content[key] = `${type}-${key}`;
  return content;
}

describe.skipIf(!local)("public log table is insert-only (Pacote nº 4 instr. 1, PRONTO QUANDO)", () => {
  afterAll(async () => prisma?.$disconnect());

  for (const type of EVENT_TYPES) {
    it(`stores a "${type}" event with its content hash`, async () => {
      await prisma!.$transaction(async (tx) => appendEvent(tx, type, sample(type)));
      const rows = await prisma!.$queryRaw<{ type: string; content: string; ok: boolean }[]>`
        SELECT "type"::text AS type, "content", "contentHash" = encode(sha256(convert_to("content", 'UTF8')), 'hex') AS ok
        FROM "PublicLogEvent" WHERE "content" LIKE ${`%${marker}%`} AND "type"::text = ${type}`;
      expect(rows).toHaveLength(1);
      expect(rows[0]!.ok).toBe(true);
    });
  }

  it("an UPDATE, DELETE or TRUNCATE from the app fails, by raw SQL and by the Prisma model", async () => {
    const attempts: (() => Promise<unknown>)[] = [
      () => prisma!.$executeRaw`UPDATE "PublicLogEvent" SET "content" = '{}' WHERE "content" LIKE ${`%${marker}%`}`,
      () => prisma!.$executeRaw`DELETE FROM "PublicLogEvent" WHERE "content" LIKE ${`%${marker}%`}`,
      () => prisma!.$executeRawUnsafe(`TRUNCATE "PublicLogEvent" CASCADE`),
      () => prisma!.publicLogEvent.updateMany({ where: { content: { contains: marker } }, data: { content: "{}" } }),
      () => prisma!.publicLogEvent.deleteMany({ where: { content: { contains: marker } } }),
      () => prisma!.$executeRawUnsafe(`DELETE FROM "PublicLogBlock"`),
      () => prisma!.$executeRawUnsafe(`UPDATE "PublicLogSeq" SET "blockN" = 0`),
    ];
    for (const attempt of attempts) {
      await expect(attempt()).rejects.toThrow(/append-only|permission denied/);
    }
    const left = await prisma!.publicLogEvent.count({ where: { content: { contains: marker } } });
    expect(left).toBe(EVENT_TYPES.length);
  });

  it("no role holds UPDATE, DELETE or TRUNCATE in the table ACLs, the migration role included", async () => {
    const rows = await prisma!.$queryRaw<{ table: string; grantee: string; privilege: string }[]>`
      SELECT c.relname AS table, COALESCE(r.rolname, 'PUBLIC') AS grantee, a.privilege_type AS privilege
      FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a LEFT JOIN pg_roles r ON r.oid = a.grantee
      WHERE c.relname IN ('PublicLogEvent', 'PublicLogSeq', 'PublicLogBlock')`;
    const tables = new Set(rows.map((row) => row.table));
    expect(tables).toEqual(new Set(["PublicLogEvent", "PublicLogSeq", "PublicLogBlock"]));
    expect(rows.filter((row) => ["UPDATE", "DELETE", "TRUNCATE"].includes(row.privilege))).toEqual([]);
    expect(rows.some((row) => row.privilege === "INSERT")).toBe(true);
  });

  it("the database refuses a type outside Art. 50 even without the app check", async () => {
    await expect(
      prisma!.$executeRaw`INSERT INTO "PublicLogEvent" ("type", "content", "contentHash") VALUES (${"vote"}::"PublicLogEventType", '{}', ${"0".repeat(64)})`,
    ).rejects.toThrow();
  });

  it("writing an event is exactly one statement in the caller's transaction (no extra round trip)", async () => {
    const queries: string[] = [];
    prisma!.$on("query" as never, (event: Prisma.QueryEvent) => queries.push(event.query));
    let inside = 0;
    await prisma!.$transaction(async (tx) => {
      const before = queries.length;
      await appendEvent(tx, "stack_admission", { entry: `${marker}-single` });
      inside = queries.length - before;
    });
    expect(inside).toBe(1);
    let many = 0;
    await prisma!.$transaction(async (tx) => {
      const before = queries.length;
      await appendEvents(tx, [
        { type: "judging_duty_fulfilled", content: { run: marker, entry: "a", wave: {} } },
        { type: "judging_duty_fulfilled", content: { run: marker, entry: "b", wave: {} } },
      ]);
      many = queries.length - before;
    });
    expect(many).toBe(1);
  });

  it("a rolled-back transaction leaves no event", async () => {
    await expect(
      prisma!.$transaction(async (tx) => {
        await appendEvent(tx, "stack_admission", { entry: `${marker}-rollback` });
        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");
    expect(await prisma!.publicLogEvent.count({ where: { content: { contains: `${marker}-rollback` } } })).toBe(0);
  });
});
