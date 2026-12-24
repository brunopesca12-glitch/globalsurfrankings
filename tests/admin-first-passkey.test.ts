import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminSignedInWithPasskey } from "@/lib/admin-passkey";

type UserRow = {
  id: string;
  email: string;
  role: "ADMIN" | "ATHLETE";
  passkeys: { id: string }[];
};

type EnrollmentRow = {
  id: string;
  userId: string;
  email: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
};

type PasskeyRow = { id: string; userId: string; credentialId: string };

const db = vi.hoisted(() => ({
  users: new Map<string, UserRow>(),
  enrollments: new Map<string, EnrollmentRow>(),
  passkeys: [] as PasskeyRow[],
  nextId: 1,
}));

function userByEmail(email: string): UserRow | null {
  return [...db.users.values()].find((user) => user.email === email) ?? null;
}

function withPasskeys(user: UserRow | null) {
  if (!user) return null;
  return {
    ...user,
    passkeys: db.passkeys.filter((row) => row.userId === user.id).map((row) => ({ id: row.id })),
  };
}

vi.mock("@/lib/db", () => {
  const prisma = {
    user: {
      findUnique: async ({ where }: { where: { email?: string; id?: string } }) => {
        const user = where.email ? userByEmail(where.email) : where.id ? db.users.get(where.id) ?? null : null;
        return withPasskeys(user);
      },
    },
    adminFirstPasskeyEnrollment: {
      updateMany: async ({
        where,
        data,
      }: {
        where: { userId?: string; usedAt?: null; id?: string; expiresAt?: { gt: Date } };
        data: { usedAt: Date };
      }) => {
        let count = 0;
        for (const row of db.enrollments.values()) {
          if (where.userId && row.userId !== where.userId) continue;
          if (where.id && row.id !== where.id) continue;
          if (where.usedAt === null && row.usedAt) continue;
          if (where.expiresAt?.gt && row.expiresAt.getTime() <= where.expiresAt.gt.getTime()) continue;
          row.usedAt = data.usedAt;
          count += 1;
        }
        return { count };
      },
      create: async ({ data }: { data: Omit<EnrollmentRow, "id" | "usedAt"> }) => {
        const row = { id: `enr-${db.nextId++}`, usedAt: null, ...data };
        db.enrollments.set(row.tokenHash, row);
        return row;
      },
      findUnique: async ({ where }: { where: { tokenHash: string } }) => {
        const row = db.enrollments.get(where.tokenHash);
        if (!row) return null;
        const user = withPasskeys(db.users.get(row.userId) ?? null);
        if (!user) return null;
        return { ...row, user };
      },
    },
    passkeyCredential: {
      create: async ({ data }: { data: { userId: string; credentialId: string } }) => {
        const row = { id: `pk-${db.nextId++}`, userId: data.userId, credentialId: data.credentialId };
        db.passkeys.push(row);
        const user = db.users.get(data.userId);
        if (user) user.passkeys = [{ id: row.id }];
        return row;
      },
      findMany: async ({ where }: { where: { userId: string } }) =>
        db.passkeys.filter((row) => row.userId === where.userId),
    },
  };
  const client = Object.assign(prisma, {
    $transaction: async (fn: (tx: typeof prisma) => Promise<unknown>) => fn(prisma),
  });
  return { prisma: client };
});

import {
  ADMIN_FIRST_PASSKEY_TTL_MS,
  adminFirstPasskeyEnrollmentAllowed,
  attachFirstAdminPasskey,
  hashAdminFirstPasskeyToken,
  issueAdminFirstPasskeyEnrollment,
  peekAdminFirstPasskeyEnrollment,
} from "@/lib/admin-first-passkey";

function seedAdmin() {
  db.users.set("admin-1", { id: "admin-1", email: "bruno@gsr.surf", role: "ADMIN", passkeys: [] });
}

function seedAthlete() {
  db.users.set("ath-1", { id: "ath-1", email: "brunopesca12@gmail.com", role: "ATHLETE", passkeys: [] });
}

describe("admin first passkey enrollment", () => {
  beforeEach(() => {
    db.users.clear();
    db.enrollments.clear();
    db.passkeys = [];
    db.nextId = 1;
    seedAdmin();
    seedAthlete();
  });

  it("lets the admin with zero passkeys enroll once", async () => {
    const issued = await issueAdminFirstPasskeyEnrollment("bruno@gsr.surf");
    expect(issued.userId).toBe("admin-1");
    expect(issued.token.length).toBeGreaterThan(20);
    expect([...db.enrollments.values()][0]?.tokenHash).toBe(hashAdminFirstPasskeyToken(issued.token));
    expect([...db.enrollments.values()][0]?.tokenHash).not.toBe(issued.token);

    const open = await peekAdminFirstPasskeyEnrollment(issued.token);
    expect(open).toMatchObject({ userId: "admin-1", email: "bruno@gsr.surf" });

    const attached = await attachFirstAdminPasskey({
      token: issued.token,
      enrollmentId: open!.enrollmentId,
      credentialId: "cred-1",
      publicKey: new Uint8Array([1, 2, 3]),
      counter: 0,
    });
    expect(attached).toEqual({ ok: true, userId: "admin-1" });
    expect(db.passkeys).toEqual([expect.objectContaining({ userId: "admin-1", credentialId: "cred-1" })]);
    expect(db.users.get("admin-1")?.role).toBe("ADMIN");
  });

  it("refuses when a passkey already exists", async () => {
    db.passkeys.push({ id: "pk-existing", userId: "admin-1", credentialId: "already" });
    await expect(issueAdminFirstPasskeyEnrollment("bruno@gsr.surf")).rejects.toThrow(/already has a passkey/);

    db.passkeys = [];
    const issued = await issueAdminFirstPasskeyEnrollment("bruno@gsr.surf");
    db.passkeys.push({ id: "pk-existing", userId: "admin-1", credentialId: "already" });
    await expect(peekAdminFirstPasskeyEnrollment(issued.token)).resolves.toBeNull();
    const openId = [...db.enrollments.values()][0]!.id;
    await expect(
      attachFirstAdminPasskey({
        token: issued.token,
        enrollmentId: openId,
        credentialId: "cred-2",
        publicKey: new Uint8Array([1, 2, 3]),
        counter: 0,
      }),
    ).resolves.toEqual({ ok: false });
    expect(db.passkeys).toHaveLength(1);
  });

  it("refuses reuse of the original token after a successful enrollment", async () => {
    const issued = await issueAdminFirstPasskeyEnrollment("bruno@gsr.surf");
    const open = await peekAdminFirstPasskeyEnrollment(issued.token);
    await attachFirstAdminPasskey({
      token: issued.token,
      enrollmentId: open!.enrollmentId,
      credentialId: "cred-1",
      publicKey: new Uint8Array([1, 2, 3]),
      counter: 0,
    });
    await expect(peekAdminFirstPasskeyEnrollment(issued.token)).resolves.toBeNull();
    await expect(
      attachFirstAdminPasskey({
        token: issued.token,
        enrollmentId: open!.enrollmentId,
        credentialId: "cred-2",
        publicKey: new Uint8Array([1, 2, 3]),
        counter: 0,
      }),
    ).resolves.toEqual({ ok: false });
    expect(db.passkeys).toHaveLength(1);
  });

  it("refuses an expired token", async () => {
    const now = new Date("2026-12-24T15:00:00.000Z");
    const issued = await issueAdminFirstPasskeyEnrollment("bruno@gsr.surf", now);
    const later = new Date(now.getTime() + ADMIN_FIRST_PASSKEY_TTL_MS + 1);
    await expect(peekAdminFirstPasskeyEnrollment(issued.token, later)).resolves.toBeNull();
    const openId = [...db.enrollments.values()][0]!.id;
    await expect(
      attachFirstAdminPasskey({
        token: issued.token,
        enrollmentId: openId,
        credentialId: "cred-1",
        publicKey: new Uint8Array([1, 2, 3]),
        counter: 0,
        now: later,
      }),
    ).resolves.toEqual({ ok: false });
    expect(db.passkeys).toHaveLength(0);
  });

  it("refuses a non-admin or the wrong account", async () => {
    await expect(issueAdminFirstPasskeyEnrollment("brunopesca12@gmail.com")).rejects.toThrow(/existing admin/);
    await expect(issueAdminFirstPasskeyEnrollment("missing@gsr.surf")).rejects.toThrow(/existing admin/);

    const issued = await issueAdminFirstPasskeyEnrollment("bruno@gsr.surf");
    db.users.set("admin-2", { id: "admin-2", email: "other-admin@gsr.surf", role: "ADMIN", passkeys: [] });
    const open = await peekAdminFirstPasskeyEnrollment(issued.token);
    db.users.get("admin-1")!.role = "ATHLETE";
    await expect(peekAdminFirstPasskeyEnrollment(issued.token)).resolves.toBeNull();
    await expect(
      attachFirstAdminPasskey({
        token: issued.token,
        enrollmentId: open!.enrollmentId,
        credentialId: "cred-1",
        publicKey: new Uint8Array([1, 2, 3]),
        counter: 0,
      }),
    ).resolves.toEqual({ ok: false });
    expect(db.passkeys.filter((row) => row.userId === "admin-2" || row.userId === "ath-1")).toHaveLength(0);
  });

  it("refuses a bad or altered token", async () => {
    const issued = await issueAdminFirstPasskeyEnrollment("bruno@gsr.surf");
    await expect(peekAdminFirstPasskeyEnrollment("")).resolves.toBeNull();
    await expect(peekAdminFirstPasskeyEnrollment("not-a-real-token")).resolves.toBeNull();
    await expect(peekAdminFirstPasskeyEnrollment(`${issued.token}x`)).resolves.toBeNull();
    await expect(peekAdminFirstPasskeyEnrollment(issued.token.slice(0, -1))).resolves.toBeNull();
    const open = await peekAdminFirstPasskeyEnrollment(issued.token);
    await expect(
      attachFirstAdminPasskey({
        token: "altered-token-value-that-is-long-enough",
        enrollmentId: open!.enrollmentId,
        credentialId: "cred-1",
        publicKey: new Uint8Array([1, 2, 3]),
        counter: 0,
      }),
    ).resolves.toEqual({ ok: false });
  });

  it("does not open admin pages without a later passkey sign-in", async () => {
    const issued = await issueAdminFirstPasskeyEnrollment("bruno@gsr.surf");
    const open = await peekAdminFirstPasskeyEnrollment(issued.token);
    await attachFirstAdminPasskey({
      token: issued.token,
      enrollmentId: open!.enrollmentId,
      credentialId: "cred-1",
      publicKey: new Uint8Array([1, 2, 3]),
      counter: 0,
    });
    expect(adminSignedInWithPasskey({ user: { role: "ADMIN" } })).toBe(false);
    expect(adminSignedInWithPasskey({ user: { role: "ADMIN", amr: "passkey" } })).toBe(true);
    const verify = readFileSync("app/api/admin/first-passkey/verify/route.ts", "utf8");
    expect(verify).not.toContain("signIn");
    expect(verify).not.toContain("issuePasskeyLoginTicket");
    expect(verify).not.toContain('amr: "passkey"');
    expect(readFileSync("lib/admin-passkey.ts", "utf8")).toContain('session.user.amr === "passkey"');
  });

  it("runs only on staging or local hosts, never on production", () => {
    expect(adminFirstPasskeyEnrollmentAllowed({ host: "staging.gsr.surf", vercelEnv: "preview" })).toBe(true);
    expect(adminFirstPasskeyEnrollmentAllowed({ host: "localhost:3000" })).toBe(true);
    expect(adminFirstPasskeyEnrollmentAllowed({ host: "gsr.surf", vercelEnv: "production" })).toBe(false);
    expect(adminFirstPasskeyEnrollmentAllowed({ host: "staging.gsr.surf", vercelEnv: "production" })).toBe(false);
    expect(adminFirstPasskeyEnrollmentAllowed({ host: "globalsurfrankings-git-staging.vercel.app" })).toBe(false);
  });
});

describe("signed-out passkey registration stays an athlete path", () => {
  it("still creates only a new athlete and cannot attach to the admin", () => {
    const verify = readFileSync("app/api/passkey/register/verify/route.ts", "utf8");
    expect(verify).toContain("passkey-${credentialId.slice(0, 24)}@passkey.gsr.surf");
    expect(verify).toContain('role: "ATHLETE"');
    expect(verify).toContain("session?.user?.id ?? null");
    expect(verify).not.toContain("bruno@gsr.surf");
    expect(verify).not.toContain("ADMIN");
    expect(verify).not.toContain("adminFirstPasskey");
    const enroll = readFileSync("app/api/admin/first-passkey/verify/route.ts", "utf8");
    expect(enroll).toContain("attachFirstAdminPasskey");
    expect(enroll).not.toContain("prisma.user.create");
    expect(enroll).not.toContain("role:");
  });
});
