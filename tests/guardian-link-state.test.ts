import { beforeEach, describe, expect, it, vi } from "vitest";
import { GUARDIAN_VIDEO_LICENSE_VERSION, guardianSecret, issueGuardianToken } from "@/lib/guardian";

type TokenRow = {
  id: string;
  userId: string;
  purpose: "ACCEPT" | "DELETE" | "MANAGE";
  expiresAt: Date;
  usedAt: Date | null;
};

type UserRow = {
  id: string;
  accountStatus: "ACTIVE" | "PENDING_GUARDIAN";
  athlete: { id: string } | null;
  guardian: { id: string } | null;
};

type ConsentRow = {
  userId: string;
  licenseVersion: string | null;
  revokedAt: Date | null;
  acceptedAt: Date;
};

const db = vi.hoisted(() => ({
  tokens: new Map<string, TokenRow>(),
  users: new Map<string, UserRow>(),
  consents: [] as ConsentRow[],
}));

vi.mock("@/lib/auth", () => ({
  auth: async () => null,
}));

vi.mock("next/headers", () => ({
  headers: async () => ({ get: () => null }),
  cookies: async () => ({ get: () => undefined, set: () => undefined }),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    guardianToken: {
      findUnique: async ({ where }: { where: { tokenHash: string } }) => db.tokens.get(where.tokenHash) ?? null,
    },
    user: {
      findUnique: async ({ where }: { where: { id: string } }) => db.users.get(where.id) ?? null,
    },
    guardianConsent: {
      findFirst: async ({ where }: { where: { userId: string } }) =>
        db.consents
          .filter((row) => row.userId === where.userId)
          .sort((a, b) => b.acceptedAt.getTime() - a.acceptedAt.getTime())[0] ?? null,
    },
  },
}));

import { guardianAcceptLinkOpen, guardianManageLicense } from "@/app/actions/guardian";

function storeToken(input: {
  userId: string;
  purpose: TokenRow["purpose"];
  usedAt?: Date | null;
  ttlMs?: number;
  now?: Date;
}) {
  const issued = issueGuardianToken({
    userId: input.userId,
    purpose: input.purpose,
    secret: guardianSecret(),
    ttlMs: input.ttlMs,
    now: input.now,
  });
  db.tokens.set(issued.tokenHash, {
    id: issued.tokenHash,
    userId: input.userId,
    purpose: input.purpose,
    expiresAt: issued.expiresAt,
    usedAt: input.usedAt ?? null,
  });
  return issued.token;
}

describe("guardian link state", () => {
  beforeEach(() => {
    db.tokens.clear();
    db.users.clear();
    db.consents.length = 0;
  });

  it("treats an unknown, missing, or deleted-account manage token as invalid, not revoked", async () => {
    db.consents.push({
      userId: "deleted-user",
      licenseVersion: GUARDIAN_VIDEO_LICENSE_VERSION,
      revokedAt: new Date("2026-01-01T00:00:00.000Z"),
      acceptedAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    const orphan = issueGuardianToken({ userId: "deleted-user", purpose: "MANAGE", secret: guardianSecret() });
    expect(await guardianManageLicense("not-a-token")).toBe("invalid");
    expect(await guardianManageLicense(orphan.token)).toBe("invalid");

    const token = storeToken({ userId: "deleted-user", purpose: "MANAGE" });
    expect(await guardianManageLicense(token)).toBe("invalid");
  });

  it("keeps the revoked message for a real revocation and the other notices for a live account", async () => {
    db.users.set("minor", {
      id: "minor",
      accountStatus: "ACTIVE",
      athlete: { id: "athlete" },
      guardian: { id: "guardian" },
    });
    const token = storeToken({ userId: "minor", purpose: "MANAGE" });
    db.consents.push({
      userId: "minor",
      licenseVersion: GUARDIAN_VIDEO_LICENSE_VERSION,
      revokedAt: new Date("2026-02-01T00:00:00.000Z"),
      acceptedAt: new Date("2026-02-01T00:00:00.000Z"),
    });
    expect(await guardianManageLicense(token)).toBe("revoked");

    db.consents[0] = {
      userId: "minor",
      licenseVersion: GUARDIAN_VIDEO_LICENSE_VERSION,
      revokedAt: null,
      acceptedAt: new Date("2026-03-01T00:00:00.000Z"),
    };
    expect(await guardianManageLicense(token)).toBe("current");

    db.consents[0] = {
      userId: "minor",
      licenseVersion: "2020-01-01",
      revokedAt: null,
      acceptedAt: new Date("2026-03-02T00:00:00.000Z"),
    };
    expect(await guardianManageLicense(token)).toBe("renew");
  });

  it("closes a used or expired accept link before the form, and opens a live one", async () => {
    expect(await guardianAcceptLinkOpen("")).toBe(false);
    expect(await guardianAcceptLinkOpen("not-a-token")).toBe(false);

    db.users.set("minor", {
      id: "minor",
      accountStatus: "PENDING_GUARDIAN",
      athlete: null,
      guardian: { id: "guardian" },
    });
    const used = storeToken({ userId: "minor", purpose: "ACCEPT", usedAt: new Date() });
    expect(await guardianAcceptLinkOpen(used)).toBe(false);

    const expired = storeToken({
      userId: "minor",
      purpose: "ACCEPT",
      now: new Date(Date.now() - 60_000),
      ttlMs: 1_000,
    });
    expect(await guardianAcceptLinkOpen(expired)).toBe(false);

    const open = storeToken({ userId: "minor", purpose: "ACCEPT" });
    expect(await guardianAcceptLinkOpen(open)).toBe(true);

    db.users.set("minor", {
      id: "minor",
      accountStatus: "ACTIVE",
      athlete: null,
      guardian: { id: "guardian" },
    });
    expect(await guardianAcceptLinkOpen(open)).toBe(false);

    db.users.delete("minor");
    expect(await guardianAcceptLinkOpen(open)).toBe(false);
  });
});
