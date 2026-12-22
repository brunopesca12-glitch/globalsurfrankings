import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ auth: async () => null }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

import { acceptGuardianConsent, renewGuardianVideoLicense } from "@/app/actions/guardian";
import { prisma } from "@/lib/db";
import { guardianSecret, issueGuardianToken } from "@/lib/guardian";

const databaseUrl = process.env.DATABASE_URL ?? "";
const useDatabase = /localhost|127\.0\.0\.1/.test(databaseUrl);

describe.skipIf(!useDatabase)("guardian accept and renew are closed", () => {
  const stamp = `${Date.now()}`;
  const userIds: string[] = [];

  afterAll(async () => {
    if (userIds.length > 0) {
      await prisma.guardianToken.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.guardian.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    await prisma.$disconnect();
  });

  it("does not accept or renew from an old guardian form", async () => {
    const user = await prisma.user.create({
      data: {
        email: `closed-${stamp}@test.local`,
        passwordHash: "x",
        name: "Reef",
        accountStatus: "ACTIVE",
        guardian: { create: { email: `parent-${stamp}@test.local`, signupBand: "13-15" } },
      },
    });
    userIds.push(user.id);
    const accept = issueGuardianToken({ userId: user.id, purpose: "ACCEPT", secret: guardianSecret() });
    await prisma.guardianToken.create({
      data: { userId: user.id, purpose: "ACCEPT", tokenHash: accept.tokenHash, expiresAt: accept.expiresAt },
    });
    const form = new FormData();
    form.set("token", accept.token);
    form.set("confirm", "yes");
    await expect(acceptGuardianConsent(form)).rejects.toThrow("NOT_FOUND");
    await expect(renewGuardianVideoLicense(form)).rejects.toThrow("NOT_FOUND");
    expect(await prisma.guardianConsent.count({ where: { userId: user.id } })).toBe(0);
    expect((await prisma.user.findUnique({ where: { id: user.id }, select: { accountStatus: true } }))?.accountStatus).toBe("ACTIVE");
  });
});
