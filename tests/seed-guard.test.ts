import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { seedRefusal } from "@/prisma/seed-guard";

const local = { DATABASE_URL: "postgresql://ci:ci@localhost:5432/ci", NODE_ENV: "development" };
const secretUrl = "postgresql://user:s3cret-local@ep-xxx-local.neon.tech/staging";

const guarded = [
  "prisma/seed.ts",
  "prisma/demo-experience.ts",
  "prisma/demo-judges.ts",
  "scripts/remove-demo-records.ts",
  "scripts/cleanup-demo-verdicts.ts",
  "scripts/purge-private-footage.ts",
  "scripts/reset-database.ts",
];

function guardCallBeforeConnection(source: string): boolean {
  const call = source.search(/assertSeedAllowed\s*\(\s*\)/);
  const markers = [/new\s+PrismaClient\s*\(/, /from\s+["'][^"']*lib\/db["']/, /spawnSync\s*\(/]
    .map((pattern) => source.search(pattern))
    .filter((index) => index >= 0);
  return call >= 0 && markers.length > 0 && call < Math.min(...markers);
}

describe("seed scripts refuse production", () => {
  const previous = {
    NODE_ENV: process.env.NODE_ENV,
    VERCEL_ENV: process.env.VERCEL_ENV,
    DATABASE_URL: process.env.DATABASE_URL,
    GSR_SEED_ALLOWED_HOSTS: process.env.GSR_SEED_ALLOWED_HOSTS,
  };

  afterEach(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value == null) delete process.env[key];
      else process.env[key] = value;
    }
    vi.resetModules();
    vi.doUnmock("@prisma/client");
    vi.doUnmock("node:child_process");
  });

  it("allows an explicit local host when the process is not production", () => {
    expect(seedRefusal(local)).toBeNull();
    expect(seedRefusal({ ...local, DATABASE_URL: "postgresql://ci:ci@127.0.0.1:5432/ci" })).toBeNull();
    expect(seedRefusal({ ...local, DATABASE_URL: "postgresql://[::1]:5432/ci" })).toBeNull();
    expect(seedRefusal({ ...local, DATABASE_URL: "postgresql:///ci?host=/var/run/postgresql" })).toBeNull();
    expect(seedRefusal({ ...local, VERCEL_ENV: "   " })).toBeNull();
  });

  it("allows a staging host only when it is listed and VERCEL_ENV is set", () => {
    const remote = "postgresql://user:s3cret@ep-staging.neon.tech/neondb";
    expect(
      seedRefusal({
        NODE_ENV: "development",
        VERCEL_ENV: "preview",
        DATABASE_URL: remote,
        GSR_SEED_ALLOWED_HOSTS: " ep-staging.neon.tech ",
      }),
    ).toBeNull();
    expect(seedRefusal({ NODE_ENV: "development", VERCEL_ENV: "preview", DATABASE_URL: remote })).toMatch(/not listed/);
    expect(seedRefusal({ NODE_ENV: "development", DATABASE_URL: remote, GSR_SEED_ALLOWED_HOSTS: "ep-staging.neon.tech" })).toMatch(
      /VERCEL_ENV is missing/,
    );
  });

  it("refuses production env flags even when the database is local", () => {
    expect(seedRefusal({ ...local, NODE_ENV: "Production" })).toBe("Refusing to seed: NODE_ENV is production.");
    expect(seedRefusal({ ...local, NODE_ENV: " production ", VERCEL_ENV: "development" })).toBe(
      "Refusing to seed: NODE_ENV is production.",
    );
    const refused = seedRefusal({ ...local, VERCEL_ENV: "production", DATABASE_URL: secretUrl.replace("ep-xxx-local", "localhost") });
    expect(refused).toBe("Refusing to seed: VERCEL_ENV is production.");
    expect(refused).not.toContain("s3cret");
    expect(refused).not.toContain("postgresql://");
  });

  it("refuses a disguised production host, a staging database name, and credentials", () => {
    const cases = [
      "postgresql://user:local@ep-xxx-local.neon.tech/neondb",
      "postgresql://user:p@ep-ancient-pond.eu-central-1.aws.neon.tech/staging",
      "postgres://user:local@127.0.0.1.evil.com/local",
      secretUrl,
    ];
    for (const url of cases) {
      const message = seedRefusal({ NODE_ENV: "development", VERCEL_ENV: "preview", DATABASE_URL: url });
      expect(message, url).toMatch(/not listed/);
      expect(message).not.toContain(url);
      expect(message).not.toContain("s3cret");
      expect(message).not.toContain("local@");
      expect(message).not.toContain("ep-xxx-local");
      expect(message).not.toContain("127.0.0.1.evil.com");
    }
    expect(seedRefusal({ NODE_ENV: "development", VERCEL_ENV: "preview" })).toMatch(/not listed/);
  });

  it("calls the guard before any database connection", async () => {
    expect(readFileSync("package.json", "utf8")).toContain('"db:reset": "tsx scripts/reset-database.ts"');
    expect(readFileSync("package.json", "utf8")).not.toContain("prisma migrate reset");
    for (const file of guarded) {
      expect(guardCallBeforeConnection(readFileSync(file, "utf8")), file).toBe(true);
    }

    const nodeEnv: string = "NODE_ENV";
    const vercelEnv: string = "VERCEL_ENV";
    const databaseUrl: string = "DATABASE_URL";
    process.env[nodeEnv] = "Production";
    process.env[vercelEnv] = "";
    process.env[databaseUrl] = secretUrl;
    delete process.env.GSR_SEED_ALLOWED_HOSTS;
    let constructed = 0;
    let spawned = 0;
    vi.doMock("@prisma/client", () => ({
      PrismaClient: class {
        constructor() {
          constructed += 1;
        }
        $disconnect() {
          return Promise.resolve();
        }
      },
    }));
    vi.doMock("node:child_process", () => ({
      spawnSync() {
        spawned += 1;
        return { status: 0 };
      },
    }));

    const loads: [string, () => Promise<unknown>][] = [
      ["prisma/seed.ts", () => import("../prisma/seed.ts")],
      ["prisma/demo-experience.ts", () => import("../prisma/demo-experience.ts")],
      ["prisma/demo-judges.ts", () => import("../prisma/demo-judges.ts")],
      ["scripts/remove-demo-records.ts", () => import("../scripts/remove-demo-records.ts")],
      ["scripts/cleanup-demo-verdicts.ts", () => import("../scripts/cleanup-demo-verdicts.ts")],
      ["scripts/purge-private-footage.ts", () => import("../scripts/purge-private-footage.ts")],
      ["scripts/reset-database.ts", () => import("../scripts/reset-database.ts")],
    ];
    for (const [file, load] of loads) {
      constructed = 0;
      spawned = 0;
      vi.resetModules();
      await expect(load(), file).rejects.toThrow("Refusing to seed: NODE_ENV is production.");
      expect(constructed, file).toBe(0);
      expect(spawned, file).toBe(0);
    }
  });
});
