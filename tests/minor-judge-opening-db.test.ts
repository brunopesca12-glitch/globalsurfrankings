import { afterAll, describe, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PrismaClient } from "@prisma/client";
import { hashSync } from "bcryptjs";
import { minorJudgeCode } from "@/lib/public-log/judge-name";
import { receiptHmacSecret } from "@/lib/receipt";
import { poolRideTheme, surfer } from "./public-log-fixtures";

const dutyHeld = new Set<string>();
vi.mock("@/lib/entry-hold", async (original) => ({
  ...(await original<typeof import("@/lib/entry-hold")>()),
  loadHeldSubmissionIds: async () => new Set(dutyHeld),
}));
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

const { runMondayVerdict } = await import("@/lib/verdict");
const { default: ReceiptPage } = await import("@/app/waves/[id]/receipt/page");
const { default: VerifyPage } = await import("@/app/verify/page");
const { default: AuditPage } = await import("@/app/audit/page");

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `minor-open-${Date.now()}`;

describe.skipIf(!local)("a closed week opens an adult by name and a minor by code", () => {
  const previous = process.env.GSR_VERDICT_QUORUM;
  afterAll(async () => {
    if (previous == null) delete process.env.GSR_VERDICT_QUORUM;
    else process.env.GSR_VERDICT_QUORUM = previous;
    if (!prisma) return;
    await prisma.placement.deleteMany({ where: { athlete: { user: { email: { startsWith: prefix } } } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("shows the adult's name and the minor's code, with the ballot, on the log, the receipt and verify", async () => {
    process.env.GSR_VERDICT_QUORUM = "2";
    const db = prisma!;
    const { season, theme } = await poolRideTheme(db, 2045);
    const rider = await surfer(db, prefix, "rider");
    const adult = await surfer(db, prefix, "adult");
    const minor = await db.user.create({
      data: {
        email: `${prefix}-minor@example.com`,
        name: "Minor Judge",
        passwordHash: hashSync("public-log-test-only", 4),
        signedUpMinor: true,
        birthDate: new Date("2031-03-01"),
        athlete: {
          create: {
            displayName: "Minor Judge",
            slug: `${prefix}-minor-slug`,
            sex: "M",
            birthDate: new Date("2031-03-01"),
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
        videoUrl: `https://video.gsr.surf/${prefix}/rider`,
        isoYear: 2045,
        isoWeek: 5,
        tollCents: 0,
        status: "SUBMITTED",
        category: "OPEN",
        sex: "M",
        createdAt: new Date("2045-02-01T12:00:00.000Z"),
      },
    });
    for (const userId of [adult.id, minor.id]) {
      await db.ballot.create({
        data: {
          userId,
          entryId: entry.id,
          college: "PUBLIC",
          isoYear: 2045,
          isoWeek: 5,
          status: "SEALED",
          hi: 9,
          place: 1,
          sealedAt: new Date("2045-02-03T12:00:00.000Z"),
        },
      });
    }

    await runMondayVerdict(new Date("2045-02-08T15:00:00.000Z"));
    for (const userId of [adult.id, minor.id]) {
      await db.voteCommit.create({
        data: {
          entryId: entry.id,
          probeEntryId: entry.id,
          userId,
          pseudonym: "sealed",
          choice: "BETTER",
          nonce: "n",
          committedAt: new Date("2045-02-03T12:00:00.000Z"),
          payloadHash: "ab".repeat(32),
          eyeScore: 50,
          eyeLevel: "Lineup",
          qualified: true,
          calibrated: true,
          themeSlug: "wave-pool",
          isoYear: 2045,
          isoWeek: 5,
        },
      });
    }
    const events = await db.publicLogEvent.findMany({ where: { type: "ballot_opening" }, orderBy: { id: "desc" }, take: 20 });
    const mine = events.map((event) => JSON.parse(event.content) as { judge: string; ballot: string }).filter((opening) => opening.ballot.includes(entry.id));
    expect(mine).toHaveLength(2);
    const code = minorJudgeCode(minor.id, receiptHmacSecret());
    const labels = mine.map((opening) => opening.judge).sort();
    expect(labels).toContain(adult.athlete!.slug);
    expect(labels).toContain(code);
    const blob = JSON.stringify(mine);
    expect(blob).not.toContain(minor.id);
    expect(blob).not.toContain(`${prefix}-minor-slug`);
    expect(blob).not.toContain("Minor Judge");
    expect(blob).toContain(entry.id);

    const receipt = renderToStaticMarkup(await ReceiptPage({ params: Promise.resolve({ id: entry.id }) }));
    const verify = renderToStaticMarkup(await VerifyPage());
    const audit = renderToStaticMarkup(await AuditPage());
    for (const html of [receipt, verify, audit]) {
      expect(html).toContain(adult.athlete!.slug);
      expect(html).toContain(code);
      expect(html).not.toContain(`${prefix}-minor-slug`);
      expect(html).not.toContain("Minor Judge");
    }
    for (const html of [verify, audit]) expect(html).toContain(entry.id);
  });
});
