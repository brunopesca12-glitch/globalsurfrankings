import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { databaseIsExplicitlyNonProduction, seedRefusal } from "@/prisma/seed-guard";

const local = { DATABASE_URL: "postgresql://ci:ci@localhost:5432/ci", NODE_ENV: "development" };

describe("seed scripts refuse production", () => {
  it("allows a local database when the process is not production", () => {
    expect(seedRefusal(local)).toBeNull();
    expect(seedRefusal({ ...local, DATABASE_URL: "postgresql://ci:ci@127.0.0.1:5432/ci" })).toBeNull();
    expect(
      seedRefusal({
        NODE_ENV: "development",
        DATABASE_URL: "postgresql://user:secret@ep-name.eu-central-1.aws.neon.tech/gsr_staging",
      }),
    ).toBeNull();
  });

  it("refuses production env flags even when the database is local", () => {
    expect(seedRefusal({ ...local, NODE_ENV: "production" })).toBe("Refusing to seed: NODE_ENV is production.");
    expect(seedRefusal({ ...local, VERCEL_ENV: "production" })).toBe("Refusing to seed: VERCEL_ENV is production.");
  });

  it("refuses a remote database that is not marked local or staging", () => {
    const remote = "postgresql://user:secretlocal@ep-ancient-pond.eu-central-1.aws.neon.tech/neondb";
    expect(databaseIsExplicitlyNonProduction(remote)).toBe(false);
    expect(seedRefusal({ NODE_ENV: "development", DATABASE_URL: remote })).toBe(
      "Refusing to seed: DATABASE_URL is not explicitly marked as local or staging.",
    );
    expect(seedRefusal({ NODE_ENV: "development" })).toBe(
      "Refusing to seed: DATABASE_URL is not explicitly marked as local or staging.",
    );
  });

  it("is called before the three seed scripts write", () => {
    for (const file of ["prisma/seed.ts", "prisma/demo-experience.ts", "prisma/demo-judges.ts"]) {
      const source = readFileSync(file, "utf8");
      expect(source, file).toContain("assertSeedAllowed()");
    }
  });
});
