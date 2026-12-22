import { afterAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";
import { hashSync } from "bcryptjs";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

const { deleteMinorByGuardian } = await import("@/app/actions/guardian");
const { default: GuardianAcceptPage } = await import("@/app/guardian/accept/page");
const { default: GuardianDeletePage } = await import("@/app/guardian/delete/page");
const { default: GuardianManagePage } = await import("@/app/guardian/manage/page");
const { guardianSecret, issueGuardianToken } = await import("@/lib/guardian");

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `guardian-closed-${Date.now()}`;

describe("closed guardian pages", () => {
  it("does not serve the old accept, delete, or manage forms", () => {
    expect(() => GuardianAcceptPage()).toThrow("NOT_FOUND");
    expect(() => GuardianDeletePage()).toThrow("NOT_FOUND");
    expect(() => GuardianManagePage()).toThrow("NOT_FOUND");
  });
});

describe.skipIf(!local)("an old guardian DELETE token", () => {
  afterAll(async () => {
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("cannot delete the account", async () => {
    const user = await prisma!.user.create({
      data: {
        email: `${prefix}@example.com`,
        name: "Kept Account",
        passwordHash: hashSync("guardian-closed-test-only", 4),
        accountStatus: "ACTIVE",
      },
    });
    const issued = issueGuardianToken({ userId: user.id, purpose: "DELETE", secret: guardianSecret() });
    await prisma!.guardianToken.create({
      data: { userId: user.id, purpose: "DELETE", tokenHash: issued.tokenHash, expiresAt: issued.expiresAt },
    });
    const form = new FormData();
    form.set("token", issued.token);
    form.set("confirm", "yes");
    await expect(deleteMinorByGuardian(form)).rejects.toThrow("NOT_FOUND");
    expect(await prisma!.user.findUnique({ where: { id: user.id }, select: { id: true } })).toEqual({ id: user.id });
  });
});
