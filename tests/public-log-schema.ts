import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

/** Split the public-log migration into statements, keeping $$ bodies whole. */
export function migrationStatements(migration = "20261211150000_public_log"): string[] {
  const sql = readFileSync(path.resolve(__dirname, `../prisma/migrations/${migration}/migration.sql`), "utf8");
  const statements: string[] = [];
  let current = "";
  let inDollar = false;
  for (const line of sql.split("\n")) {
    if (/^\s*--/.test(line) && !inDollar) continue;
    current += `${line}\n`;
    const dollars = (line.match(/\$\$/g) ?? []).length;
    if (dollars % 2 === 1) inDollar = !inDollar;
    if (!inDollar && /;\s*$/.test(line)) {
      statements.push(current.trim());
      current = "";
    }
  }
  if (current.trim()) statements.push(current.trim());
  return statements;
}

/**
 * A fresh schema with only the three log tables (the BallotVersion working table needs "User", so it is
 * skipped). Each test file gets its own chain and its own throwaway key.
 */
export async function isolatedLogSchema(databaseUrl: string, name: string): Promise<{ prisma: PrismaClient; drop: () => Promise<void> }> {
  const admin = new PrismaClient({ datasourceUrl: databaseUrl });
  await admin.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${name}" CASCADE`);
  await admin.$executeRawUnsafe(`CREATE SCHEMA "${name}"`);
  const url = new URL(databaseUrl);
  url.searchParams.set("schema", name);
  const prisma = new PrismaClient({ datasourceUrl: url.toString() });
  for (const statement of [...migrationStatements(), ...migrationStatements("20261212170000_public_log_anchor"), ...migrationStatements("20261212190000_public_log_anchor_event_type")]) {
    if (/"BallotVersion"/.test(statement)) continue;
    await prisma.$executeRawUnsafe(statement);
  }
  return {
    prisma,
    drop: async () => {
      await prisma.$disconnect();
      await admin.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${name}" CASCADE`);
      await admin.$disconnect();
    },
  };
}

/** A fresh schema with every migration applied (prisma migrate deploy), for tests that run the whole app. */
export async function freshSchemaUrl(databaseUrl: string, name: string): Promise<string> {
  const admin = new PrismaClient({ datasourceUrl: databaseUrl });
  await admin.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${name}" CASCADE`);
  await admin.$disconnect();
  const url = new URL(databaseUrl);
  url.searchParams.set("schema", name);
  const result = spawnSync("npx", ["prisma", "migrate", "deploy"], { env: { ...process.env, DATABASE_URL: url.toString() }, encoding: "utf8" });
  if (result.status !== 0) throw new Error("migrate deploy failed for the test schema");
  return url.toString();
}

export async function dropSchema(databaseUrl: string, name: string): Promise<void> {
  const admin = new PrismaClient({ datasourceUrl: databaseUrl });
  await admin.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${name}" CASCADE`);
  await admin.$disconnect();
}
