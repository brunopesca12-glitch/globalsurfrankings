import { afterAll, describe, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PrismaClient } from "@prisma/client";
import { hashSync } from "bcryptjs";
import { encryptBirthDate } from "@/lib/dob-crypto";
import { minorJudgeCode } from "@/lib/public-log/judge-name";
import { receiptHmacSecret } from "@/lib/receipt";
import { poolRideTheme, surfer } from "./public-log-fixtures";

vi.mock("@/lib/auth", () => ({ auth: async () => null }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { ...props, href }, children),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("notFound");
  },
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`);
  },
}));

const { default: ReceiptPage } = await import("@/app/waves/[id]/receipt/page");

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `receipt-enc-${Date.now()}`;

describe.skipIf(!local)("receipt label for an encrypted minor", () => {
  afterAll(async () => {
    if (!prisma) return;
    await prisma.placement.deleteMany({ where: { athlete: { user: { email: { startsWith: prefix } } } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("shows only the code when the birth date is encrypted and signedUpMinor is false", async () => {
    const db = prisma!;
    const { season, theme } = await poolRideTheme(db, 2046);
    const rider = await surfer(db, prefix, "rider");
    const enc = encryptBirthDate("2012-05-04");
    const minor = await db.user.create({
      data: {
        email: `${prefix}-minor@example.com`,
        name: "Hidden Minor",
        passwordHash: hashSync("public-log-test-only", 4),
        signedUpMinor: false,
        birthDate: new Date("1970-01-01"),
        birthDateEnc: enc,
        athlete: {
          create: {
            displayName: "Hidden Minor",
            slug: `${prefix}-minor-slug`,
            sex: "M",
            birthDate: new Date("1970-01-01"),
            birthDateEnc: enc,
            country: "BR",
            verification: "VERIFIED",
            hashtags: [],
          },
        },
      },
    });
    const entry = await db.entry.create({
      data: {
        athleteId: rider.athlete!.id,
        themeId: theme.id,
        seasonId: season.id,
        environment: "POOL",
        videoUrl: `/media/entries/${prefix}`,
        isoYear: 2046,
        isoWeek: 6,
        tollCents: 0,
        status: "PLACED",
        category: "OPEN",
        sex: "M",
      },
    });
    const board = await db.board.upsert({
      where: { themeId_category_sex: { themeId: theme.id, category: "OPEN", sex: "M" } },
      update: {},
      create: { themeId: theme.id, category: "OPEN", sex: "M" },
    });
    await db.placement.create({
      data: { boardId: board.id, entryId: entry.id, athleteId: rider.athlete!.id, place: 40 },
    });
    await db.ballot.create({
      data: {
        userId: minor.id,
        entryId: entry.id,
        college: "PUBLIC",
        isoYear: 2046,
        isoWeek: 6,
        status: "SEALED",
        hi: 9,
        place: 1,
        sealedAt: new Date("2046-02-03T12:00:00.000Z"),
      },
    });
    await db.voteCommit.create({
      data: {
        entryId: entry.id,
        probeEntryId: entry.id,
        userId: minor.id,
        pseudonym: "sealed",
        choice: "BETTER",
        nonce: "n",
        committedAt: new Date("2046-02-03T12:00:00.000Z"),
        payloadHash: "cd".repeat(32),
        eyeScore: 50,
        eyeLevel: "Lineup",
        qualified: true,
        calibrated: true,
        themeSlug: "pool-tube",
        isoYear: 2046,
        isoWeek: 6,
      },
    });

    const html = renderToStaticMarkup(await ReceiptPage({ params: Promise.resolve({ id: entry.id }) }));
    const code = minorJudgeCode(minor.id, receiptHmacSecret());
    expect(html).toContain(code);
    expect(html).not.toContain("Hidden Minor");
    expect(html).not.toContain(`${prefix}-minor-slug`);
  });
});
