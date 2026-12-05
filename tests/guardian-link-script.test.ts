import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as script from "../scripts/qa/guardian-link.mjs";
import { hashGuardianToken, verifyGuardianToken } from "@/lib/guardian";

const staging = "postgresql://user:secret@ep-orange-dew-b6z9j578.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require";
const stagingPooled = "postgresql://user:secret@ep-orange-dew-b6z9j578-pooler.c-2.sa-east-1.aws.neon.tech/neondb";

describe("scripts/qa/guardian-link.mjs: staging lock", () => {
  it("accepts only the staging endpoint (direct or pooled)", () => {
    expect(() => script.assertStagingDatabase(staging, {})).not.toThrow();
    expect(() => script.assertStagingDatabase(stagingPooled, {})).not.toThrow();
  });

  it("refuses production, local, lookalikes, userinfo tricks, and a missing or broken URL", () => {
    const refused = [
      "postgresql://u:p@ep-broad-dust-au31jsy6.c-10.us-east-1.aws.neon.tech/neondb",
      "postgresql://u:p@localhost:5432/ci",
      "postgresql://u:p@ep-orange-dew-b6z9j578.evil.com/neondb",
      "postgresql://u:p@ep-orange-dew-b6z9j578.c-2.sa-east-1.aws.neon.tech.evil.com/neondb",
      "postgresql://u:p@xep-orange-dew-b6z9j578.c-2.sa-east-1.aws.neon.tech/neondb",
      "postgresql://ep-orange-dew-b6z9j578.c-2.sa-east-1.aws.neon.tech@evil.example/neondb",
      "postgresql://u:p@evil.example/ep-orange-dew-b6z9j578.c-2.sa-east-1.aws.neon.tech",
      "not a url",
      "",
    ];
    for (const url of refused) expect(() => script.assertStagingDatabase(url, {})).toThrow(/Refused/);
    expect(() => script.assertStagingDatabase(undefined, {})).toThrow(/Refused/);
  });

  it("refuses a production environment even with the staging host, and never prints the URL", () => {
    expect(() => script.assertStagingDatabase(staging, { VERCEL_ENV: "production" })).toThrow(/production/);
    for (const url of ["postgresql://u:topsecret@prod.example/db", staging]) {
      try {
        script.assertStagingDatabase(url, { VERCEL_ENV: "production" });
      } catch (error) {
        expect(String((error as Error).message)).not.toMatch(/secret|neon\.tech|prod\.example/);
      }
    }
  });
});

describe("scripts/qa/guardian-link.mjs: the link", () => {
  const secret = "test-secret-for-guardian-link";

  it("signs the same token lib/guardian.ts verifies, and stores its hash", () => {
    for (const purpose of ["ACCEPT", "MANAGE"] as const) {
      const issued = script.signGuardianToken({ userId: "u1", purpose, secret });
      const verified = verifyGuardianToken(issued.token, secret);
      expect(verified.ok).toBe(true);
      if (verified.ok) {
        expect(verified.payload.userId).toBe("u1");
        expect(verified.payload.purpose).toBe(purpose);
      }
      expect(issued.tokenHash).toBe(hashGuardianToken(issued.token));
      expect(verifyGuardianToken(issued.token, "another-secret").ok).toBe(false);
    }
  });

  function fakePrisma(user: unknown) {
    const created: { data: { tokenHash: string; purpose: string; userId: string } }[] = [];
    return {
      created,
      user: { findUnique: async () => user },
      guardianToken: { create: async (args: { data: { tokenHash: string; purpose: string; userId: string } }) => void created.push(args) },
    };
  }
  const minor = (extra: object = {}) => ({
    id: "u1",
    accountStatus: "ACTIVE",
    guardian: { id: "g1" },
    athlete: { slug: "qa-minor" },
    ...extra,
  });

  it("prints a manage link on staging.gsr.surf and stores only the hash", async () => {
    const prisma = fakePrisma(minor());
    const url = new URL(await script.mintGuardianLink({ prisma, email: "QA@Example.com", kind: "manage", secret }));
    expect(url.origin + url.pathname).toBe("https://staging.gsr.surf/guardian/manage");
    const token = url.searchParams.get("token")!;
    expect(verifyGuardianToken(token, secret).ok).toBe(true);
    expect(prisma.created).toHaveLength(1);
    expect(prisma.created[0]!.data.tokenHash).toBe(hashGuardianToken(token));
    expect(prisma.created[0]!.data.purpose).toBe("MANAGE");
    expect(JSON.stringify(prisma.created)).not.toContain(token);
    const pt = new URL(await script.mintGuardianLink({ prisma, email: "x@y.z", kind: "manage", secret, pt: true }));
    expect(pt.pathname).toBe("/pt/guardian/manage");
  });

  it("accept needs a PENDING_GUARDIAN account", async () => {
    await expect(script.mintGuardianLink({ prisma: fakePrisma(minor()), email: "a@b.c", kind: "accept", secret })).rejects.toThrow(/not waiting/);
    const pending = fakePrisma(minor({ accountStatus: "PENDING_GUARDIAN" }));
    const url = new URL(await script.mintGuardianLink({ prisma: pending, email: "a@b.c", kind: "accept", secret }));
    expect(url.pathname).toBe("/guardian/accept");
  });

  it("refuses an adult account (no guardian), ana-luz, an unknown email, a bad kind and a missing secret", async () => {
    const run = (user: unknown, kind = "manage", s = secret) =>
      script.mintGuardianLink({ prisma: fakePrisma(user), email: "a@b.c", kind, secret: s });
    await expect(run(minor({ guardian: null }))).rejects.toThrow(/no guardian/);
    await expect(run(minor({ athlete: { slug: "ana-luz" } }))).rejects.toThrow(/not for QA/);
    await expect(run(null)).rejects.toThrow(/No account/);
    await expect(run(minor(), "delete")).rejects.toThrow(/--link/);
    await expect(run(minor(), "manage", "")).rejects.toThrow(/AUTH_SECRET/);
  });
});

describe("scripts/qa/guardian-link.mjs: not part of the app or the build", () => {
  function sources(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const full = path.join(dir, name);
      if (name === "node_modules" || name === ".next") return [];
      return statSync(full).isDirectory() ? sources(full) : /\.(ts|tsx|mjs|js)$/.test(name) ? [full] : [];
    });
  }

  it("nothing under app/, lib/, components/ or middleware references it, and the build config does not include it", () => {
    const root = path.resolve(__dirname, "..");
    const files = ["app", "lib", "components"].flatMap((dir) => sources(path.join(root, dir)));
    files.push(path.join(root, "middleware.ts"), path.join(root, "instrumentation.ts"), path.join(root, "next.config.ts"));
    const offenders = files.filter((file) => /guardian-link\.mjs|scripts\/qa/.test(readFileSync(file, "utf8")));
    expect(offenders).toEqual([]);
    const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as { scripts: Record<string, string> };
    expect(Object.values(pkg.scripts).some((command) => command.includes("scripts/qa"))).toBe(false);
  });
});
