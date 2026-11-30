import { readFileSync, readdirSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { pointsForAthlete } from "@/lib/data";
import { getLocale } from "@/lib/locale";
import { DEFAULT_DEFENSE_DAYS, saoPauloDateTime } from "@/lib/retention";

const session = vi.hoisted(() => ({ id: "", role: "ATHLETE" as "ADMIN" | "ATHLETE" }));

vi.mock("@/lib/auth", () => ({
  auth: async () => (session.id ? { user: { id: session.id, role: session.role } } : null),
}));

vi.mock("next/cache", () => ({
  revalidatePath: () => undefined,
}));

vi.mock("next/navigation", async () => {
  const actual = await vi.importActual<typeof import("next/navigation")>("next/navigation");
  return {
    ...actual,
    redirect: (url: string) => {
      throw new Error(`REDIRECT ${url}`);
    },
  };
});

import { DefenseBanner } from "@/components/DefenseBanner";
import { decideConduct } from "@/app/actions/conduct";
import { removeEntry, suspendFromReport } from "@/app/actions/review";
import { deliverConductNotice } from "@/lib/conduct-notice";
import { eraseAccount } from "@/lib/erasure";
import { GET as complianceCron } from "@/app/api/cron/compliance/route";
import ReceiptPage from "@/app/videos/[id]/receipt/page";
import { getEditionBoard, getSeasonRankings } from "@/lib/data";
import { canSubmitOpenBallot } from "@/lib/judgeable";

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `remove-placed-${Date.now()}`;

async function catchRedirect(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT ")) return error.message.slice("REDIRECT ".length);
    throw error;
  }
  throw new Error("expected redirect");
}

function isNotFound(error: unknown): boolean {
  const digest = error instanceof Error ? String((error as { digest?: string }).digest ?? error.message) : "";
  return digest.includes("404");
}

describe.skipIf(!local)("desk removal rites", () => {
  afterAll(async () => {
    if (!prisma) return;
    const users = await prisma.user.findMany({ where: { email: { startsWith: prefix } }, select: { id: true } });
    const ids = users.map((user) => user.id);
    await prisma.conductCase.deleteMany({ where: { OR: [{ userId: { in: ids } }, { subjectUserId: { in: ids } }] } });
    await prisma.dataRequest.deleteMany({ where: { userId: { in: ids } } });
    await prisma.placement.deleteMany({ where: { athlete: { userId: { in: ids } } } });
    await prisma.accountErasure.deleteMany({ where: { userId: { in: ids } } });
    await prisma.ballot.deleteMany({ where: { OR: [{ userId: { in: ids } }, { entry: { athlete: { userId: { in: ids } } } }] } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  });

  async function seasonAndTheme() {
    if (!prisma) throw new Error("no database");
    let season = await prisma.season.findUnique({ where: { vintage: 2027 }, include: { themes: true } });
    if (!season) {
      season = await prisma.season.create({
        data: {
          vintage: 2027,
          name: "Season One",
          startsOn: new Date("2027-01-01"),
          endsOn: new Date("2027-10-31"),
          ageAsOf: new Date("2027-10-31"),
          themes: {
            create: {
              slug: "best-tube",
              name: "Best Tube",
              namePt: "Best Tube",
              finaleOn: new Date("2027-10-31"),
              sortOrder: 1,
              open: true,
              junior: false,
              masters40: true,
              masters50: false,
              oceanOnly: false,
              poolOnly: false,
            },
          },
        },
        include: { themes: true },
      });
    }
    let theme = season.themes.find((item) => item.slug === "best-tube");
    if (!theme) {
      theme = await prisma.theme.create({
        data: {
          seasonId: season.id,
          slug: "best-tube",
          name: "Best Tube",
          namePt: "Best Tube",
          finaleOn: new Date("2027-10-31"),
          sortOrder: 1,
          open: true,
          junior: false,
          masters40: true,
          masters50: false,
          oceanOnly: false,
          poolOnly: false,
        },
      });
    }
    return { season, theme };
  }

  async function fixture(label: string) {
    if (!prisma) throw new Error("no database");
    const { season, theme } = await seasonAndTheme();
    const admin = await prisma.user.create({
      data: { email: `${prefix}-${label}-desk@example.com`, name: "Desk", passwordHash: hashSync("x", 4), role: "ADMIN" },
    });
    const surfer = await prisma.user.create({
      data: {
        email: `${prefix}-${label}-a@example.com`,
        name: "Ada",
        passwordHash: hashSync("x", 4),
        athlete: {
          create: { displayName: "Ada", slug: `${prefix}-${label}-a`, sex: "M", birthDate: new Date("1994-01-01"), country: "BR", verification: "VERIFIED", hashtags: [] },
        },
      },
      include: { athlete: true },
    });
    const other = await prisma.user.create({
      data: {
        email: `${prefix}-${label}-b@example.com`,
        name: "Bea",
        passwordHash: hashSync("x", 4),
        athlete: {
          create: { displayName: "Bea", slug: `${prefix}-${label}-b`, sex: "M", birthDate: new Date("1995-01-01"), country: "BR", verification: "VERIFIED", hashtags: [] },
        },
      },
      include: { athlete: true },
    });
    const board = await prisma.board.upsert({
      where: { themeId_category_sex: { themeId: theme.id, category: "OPEN", sex: "M" } },
      update: {},
      create: { themeId: theme.id, category: "OPEN", sex: "M" },
    });
    const used = new Set((await prisma.placement.findMany({ where: { boardId: board.id }, select: { place: true } })).map((row) => row.place));
    const free = (start: number) => {
      let place = start;
      while (used.has(place)) place += 1;
      used.add(place);
      return place;
    };
    const placeA = free(1);
    const placeB = free(placeA + 1);
    const createdAt = new Date("2027-02-02T12:00:00.000Z");
    const removed = await prisma.entry.create({
      data: {
        athleteId: surfer.athlete!.id,
        themeId: theme.id,
        seasonId: season.id,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/${prefix}/${label}/a`,
        isoYear: 2027,
        isoWeek: 6,
        tollCents: 0,
        status: "PLACED",
        category: "OPEN",
        sex: "M",
        createdAt,
      },
    });
    const kept = await prisma.entry.create({
      data: {
        athleteId: other.athlete!.id,
        themeId: theme.id,
        seasonId: season.id,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/${prefix}/${label}/b`,
        isoYear: 2027,
        isoWeek: 6,
        tollCents: 0,
        status: "PLACED",
        category: "OPEN",
        sex: "M",
        createdAt,
      },
    });
    await prisma.placement.create({ data: { boardId: board.id, entryId: removed.id, athleteId: surfer.athlete!.id, place: placeA } });
    await prisma.placement.create({ data: { boardId: board.id, entryId: kept.id, athleteId: other.athlete!.id, place: placeB } });
    const ballot = await prisma.ballot.create({
      data: { userId: admin.id, entryId: removed.id, college: "ATHLETES", isoYear: 2027, isoWeek: 6, hi: 1, status: "SEALED" },
    });
    session.id = admin.id;
    session.role = "ADMIN";
    return { admin, surfer, other, removed, kept, ballot, placeB };
  }

  function form(entryId: string, reason: string, detail = "") {
    const data = new FormData();
    data.set("entryId", entryId);
    data.set("reason", reason);
    data.set("detail", detail);
    return data;
  }

  it("opens a 7-day defense for wave fraud and annuls only after the decision", async () => {
    if (!prisma) return;
    const { admin, surfer, other, removed, kept, ballot, placeB } = await fixture("fraud");
    const before = pointsForAthlete(await getSeasonRankings(), other.athlete!.id);
    expect(await catchRedirect(() => removeEntry(form(removed.id, "wave-fraud")))).toBe("/admin/review?saved=defense");
    const still = await prisma.entry.findUnique({ where: { id: removed.id }, include: { placement: true } });
    expect(still?.status).toBe("PLACED");
    expect(still?.placement?.place).toBeTruthy();
    expect((await prisma.user.findUnique({ where: { id: surfer.id } }))?.suspendedAt).toBeNull();
    const opened = await prisma.conductCase.findFirst({ where: { entryId: removed.id, status: "DEFENSE" } });
    expect(opened?.charge).toBe("wave-fraud");
    expect(opened?.noticeDeliveredAt).toBeNull();
    expect(opened?.defenseDueAt).toBeNull();
    expect(await prisma.ballot.findUnique({ where: { id: ballot.id } })).toBeTruthy();

    const early = new FormData();
    early.set("caseId", opened!.id);
    early.set("decision", "BAN");
    early.set("reason", "The report stands.");
    expect(await catchRedirect(() => decideConduct(early))).toBe("/admin/conduct?error=window");
    expect((await prisma.entry.findUnique({ where: { id: removed.id } }))?.status).toBe("PLACED");

    const html = renderToStaticMarkup(await DefenseBanner({ userId: surfer.id }));
    expect(html).toContain('href="/account/defense"');
    const delivered = await prisma.conductCase.findUnique({ where: { id: opened!.id } });
    expect(delivered?.noticeDeliveredAt).toBeTruthy();
    expect(delivered?.defenseDueAt).toBeTruthy();
    expect(delivered!.defenseDueAt!.getTime() - delivered!.noticeDeliveredAt!.getTime()).toBeGreaterThan((DEFAULT_DEFENSE_DAYS - 1) * 86_400_000);
    expect(html).toContain(saoPauloDateTime(delivered!.defenseDueAt!, await getLocale()));
    expect(html).not.toContain(delivered!.defenseDueAt!.toISOString());
    expect(await catchRedirect(() => decideConduct(early))).toBe("/admin/conduct?error=window");

    await prisma.conductCase.update({ where: { id: opened!.id }, data: { defenseAt: new Date(), defenseText: "I filmed it." } });
    const missing = new FormData();
    missing.set("caseId", opened!.id);
    missing.set("decision", "BAN");
    missing.set("reason", "");
    expect(await catchRedirect(() => decideConduct(missing))).toBe("/admin/conduct?error=decision");
    missing.set("reason", "x".repeat(501));
    expect(await catchRedirect(() => decideConduct(missing))).toBe("/admin/conduct?error=decision");
    expect((await prisma.entry.findUnique({ where: { id: removed.id } }))?.status).toBe("PLACED");
    await prisma.entry.update({ where: { id: removed.id }, data: { contentSha256: `${prefix}-fraud-hash`, publicSha256: `${prefix}-fraud-public`, frameHashes: [`${prefix}-fraud-frame`] } });
    const second = await prisma.entry.create({
      data: {
        athleteId: surfer.athlete!.id,
        themeId: removed.themeId,
        seasonId: removed.seasonId,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/${prefix}/fraud/second`,
        isoYear: 2027,
        isoWeek: 7,
        tollCents: 0,
        status: "SUBMITTED",
        category: "OPEN",
        sex: "M",
        contentSha256: `${prefix}-second-hash`,
        publicSha256: `${prefix}-second-public`,
        frameHashes: [`${prefix}-second-frame`],
      },
    });
    const decision = new FormData();
    decision.set("caseId", opened!.id);
    decision.set("decision", "BAN");
    decision.set("reason", "The report stands. The defense was read.");
    expect(await catchRedirect(() => decideConduct(decision))).toBe("/admin/conduct?saved=decided");
    expect((await prisma.conductCase.findUnique({ where: { id: opened!.id } }))?.decisionReason).toBe("The report stands. The defense was read.");
    const afterRow = await prisma.entry.findUnique({ where: { id: removed.id }, include: { placement: true } });
    expect(afterRow?.status).toBe("REMOVED");
    expect(afterRow?.placement).toBeNull();
    expect((await prisma.entry.findUnique({ where: { id: kept.id }, include: { placement: true } }))?.placement?.place).toBe(placeB);
    expect(pointsForAthlete(await getSeasonRankings(), other.athlete!.id)).toBe(before);
    expect(pointsForAthlete(await getSeasonRankings(), surfer.athlete!.id)).toBe(0);
    const log = await prisma.entryRemoval.findFirst({ where: { entryId: removed.id } });
    expect(log?.removedById).toBe(admin.id);
    expect(log?.reason).toBe("Wave fraud");
    expect(log?.decisionNote).toBe("The report stands. The defense was read.");
    expect(log?.contentSha256).toBe(`${prefix}-fraud-hash`);
    const otherLog = await prisma.entryRemoval.findFirst({ where: { entryId: second.id } });
    expect(otherLog?.contentSha256).toBe(`${prefix}-second-hash`);
    expect(otherLog?.frameHashes).toEqual([`${prefix}-second-frame`]);
    expect(await prisma.ballot.findUnique({ where: { id: ballot.id } })).toBeTruthy();
    expect(await catchRedirect(() => decideConduct(decision))).toBe("/admin/conduct?error=decision");
    expect(await prisma.entryRemoval.count({ where: { entryId: { in: [removed.id, second.id] } } })).toBe(2);
  });

  it("does not annul a multiple-account report before the decision", async () => {
    if (!prisma) return;
    const { removed } = await fixture("multi");
    expect(await catchRedirect(() => removeEntry(form(removed.id, "multiple-account")))).toBe("/admin/review?saved=defense");
    expect((await prisma.entry.findUnique({ where: { id: removed.id } }))?.status).toBe("PLACED");
    expect((await prisma.conductCase.findFirst({ where: { entryId: removed.id } }))?.charge).toBe("multiple-account");
  });

  it("requires a short text for Other and does not annul before the decision", async () => {
    if (!prisma) return;
    const { removed } = await fixture("other");
    expect(await catchRedirect(() => removeEntry(form(removed.id, "other")))).toBe("/admin/review?error=reason");
    expect(await catchRedirect(() => removeEntry(form(removed.id, "other", "x".repeat(201))))).toBe("/admin/review?error=reason");
    expect((await prisma.entry.findUnique({ where: { id: removed.id } }))?.status).toBe("PLACED");
    expect(await catchRedirect(() => removeEntry(form(removed.id, "other", "Copied from another account.")))).toBe("/admin/review?saved=defense");
    const opened = await prisma.conductCase.findFirst({ where: { entryId: removed.id } });
    expect(opened?.charge).toBe("other");
    expect(opened?.chargeDetail).toBe("Copied from another account.");
    expect((await prisma.entry.findUnique({ where: { id: removed.id } }))?.status).toBe("PLACED");
  });

  it("takes an underage or third-party wave off the board now and erases the account on the cron", async () => {
    if (!prisma) return;
    const { surfer, other, removed, kept, ballot, placeB } = await fixture("underage");
    await prisma.entry.update({ where: { id: removed.id }, data: { contentSha256: `${prefix}-underage-hash` } });
    const before = pointsForAthlete(await getSeasonRankings(), other.athlete!.id);
    expect(await catchRedirect(() => removeEntry(form(removed.id, "underage")))).toBe("/admin/review?saved=removed");
    expect((await prisma.entry.findUnique({ where: { id: removed.id }, include: { placement: true } }))?.status).toBe("REMOVED");
    expect((await prisma.entry.findUnique({ where: { id: kept.id }, include: { placement: true } }))?.placement?.place).toBe(placeB);
    expect(pointsForAthlete(await getSeasonRankings(), other.athlete!.id)).toBe(before);
    expect(await prisma.ballot.findUnique({ where: { id: ballot.id } })).toBeTruthy();
    const suspended = await prisma.user.findUnique({ where: { id: surfer.id } });
    expect(suspended?.suspendedAt).toBeTruthy();
    const banner = renderToStaticMarkup(await DefenseBanner({ userId: surfer.id }));
    expect(banner).toContain("The wave was taken off the board.");
    expect(banner).not.toContain("/account/defense");
    expect(banner).not.toContain("defense");
    const scheduled = await prisma.accountErasure.findUnique({ where: { userId: surfer.id } });
    expect(scheduled).toBeTruthy();
    expect(scheduled!.eraseAfter.getTime() - Date.now()).toBeGreaterThan(14 * 86_400_000);
    expect(scheduled!.eraseAfter.getTime() - Date.now()).toBeLessThan(16 * 86_400_000);
    const logId = (await prisma.entryRemoval.findFirst({ where: { entryId: removed.id } }))?.id;
    expect(logId).toBeTruthy();

    try {
      await ReceiptPage({ params: Promise.resolve({ id: removed.id }) });
      throw new Error("expected notFound()");
    } catch (error) {
      expect(isNotFound(error)).toBe(true);
    }

    const previous = process.env.CRON_SECRET;
    delete process.env.CRON_SECRET;
    const denied = await complianceCron(new Request("http://localhost/api/cron/compliance"));
    expect(denied.status).toBe(401);
    expect(await prisma.user.findUnique({ where: { id: surfer.id } })).toBeTruthy();

    process.env.CRON_SECRET = "rite-cron-secret";
    await prisma.accountErasure.update({ where: { userId: surfer.id }, data: { eraseAfter: new Date(Date.now() - 1000) } });
    const ran = await complianceCron(
      new Request("http://localhost/api/cron/compliance", { headers: { authorization: "Bearer rite-cron-secret" } }),
    );
    expect(ran.status).toBe(200);
    expect(await prisma.user.findUnique({ where: { id: surfer.id } })).toBeNull();
    expect(await prisma.entry.findUnique({ where: { id: removed.id } })).toBeNull();
    const keptLog = await prisma.entryRemoval.findUnique({ where: { id: logId! } });
    expect(keptLog?.contentSha256).toBe(`${prefix}-underage-hash`);
    expect((await prisma.entry.findUnique({ where: { id: kept.id }, include: { placement: true } }))?.placement?.place).toBe(placeB);
    if (previous === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previous;
  });

  it("schedules erasure for an unpublished third-party wave instead of deleting the row", async () => {
    if (!prisma) return;
    const { season, theme } = await seasonAndTheme();
    const admin = await prisma.user.create({
      data: { email: `${prefix}-draft-desk@example.com`, name: "Desk", passwordHash: hashSync("x", 4), role: "ADMIN" },
    });
    const surfer = await prisma.user.create({
      data: {
        email: `${prefix}-draft-a@example.com`,
        name: "Ada",
        passwordHash: hashSync("x", 4),
        athlete: {
          create: { displayName: "Ada", slug: `${prefix}-draft-a`, sex: "M", birthDate: new Date("1994-01-01"), country: "BR", verification: "VERIFIED", hashtags: [] },
        },
      },
      include: { athlete: true },
    });
    const draft = await prisma.entry.create({
      data: {
        athleteId: surfer.athlete!.id,
        themeId: theme.id,
        seasonId: season.id,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/${prefix}/draft`,
        isoYear: 2027,
        isoWeek: 7,
        tollCents: 0,
        status: "SUBMITTED",
        category: "OPEN",
        sex: "M",
        createdAt: new Date("2027-02-02T12:00:00.000Z"),
      },
    });
    session.id = admin.id;
    session.role = "ADMIN";
    const openBallot = await prisma.ballot.create({
      data: { userId: admin.id, entryId: draft.id, college: "ATHLETES", isoYear: 2027, isoWeek: 7, hi: 1, status: "OPEN" },
    });
    expect(await catchRedirect(() => removeEntry(form(draft.id, "third-party")))).toBe("/admin/review?saved=removed");
    expect((await prisma.entry.findUnique({ where: { id: draft.id } }))?.status).toBe("REMOVED");
    expect(await prisma.ballot.findUnique({ where: { id: openBallot.id } })).toBeNull();
    const boardView = await getEditionBoard(theme.slug, "OPEN", "M");
    expect(boardView?.pending.some((row) => row.id === draft.id)).toBe(false);
    expect(await prisma.entry.findMany({ where: { id: draft.id, status: "SUBMITTED" } })).toEqual([]);
    expect(canSubmitOpenBallot({ status: "OPEN", entryStatus: "REMOVED" })).toBe(false);
    expect((await prisma.user.findUnique({ where: { id: surfer.id } }))?.suspendedAt).toBeTruthy();
    const log = await prisma.entryRemoval.findFirst({ where: { entryId: draft.id } });
    expect(log?.reason).toBe("Third-party wave");
    const previous = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "rite-cron-secret";
    await prisma.accountErasure.update({ where: { userId: surfer.id }, data: { eraseAfter: new Date(Date.now() - 1000) } });
    await complianceCron(new Request("http://localhost/api/cron/compliance", { headers: { authorization: "Bearer rite-cron-secret" } }));
    expect(await prisma.user.findUnique({ where: { id: surfer.id } })).toBeNull();
    expect(await prisma.entry.findUnique({ where: { id: draft.id } })).toBeNull();
    expect(await prisma.entryRemoval.findUnique({ where: { id: log!.id } })).toBeTruthy();
    if (previous === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previous;
  });

  it("starts the seen-before clock only when the notice email is sent", async () => {
    if (!prisma) return;
    const { admin, surfer, removed } = await fixture("seen");
    const flag = await prisma.publicationFlag.create({ data: { entryId: removed.id, userId: admin.id } });
    const data = new FormData();
    data.set("flagId", flag.id);
    const previousScope = process.env.GSR_EMAIL_SCOPE;
    const previousKey = process.env.RESEND_API_KEY;
    delete process.env.GSR_EMAIL_SCOPE;
    process.env.RESEND_API_KEY = "test-key";
    expect(await catchRedirect(() => suspendFromReport(data))).toBe("/admin/review?saved=suspended");
    const closed = await prisma.conductCase.findFirst({ where: { flagId: flag.id } });
    expect(closed?.defenseDueAt).toBeNull();
    expect(closed?.noticeDeliveredAt).toBeNull();
    expect(closed?.noticeSentAt).toBeNull();
    expect(closed?.subjectUserId).toBe(surfer.id);
    await prisma.conductCase.delete({ where: { id: closed!.id } });

    process.env.GSR_EMAIL_SCOPE = "defense-notice";
    vi.stubGlobal("fetch", async () => new Response("ok", { status: 200 }));
    try {
      expect(await catchRedirect(() => suspendFromReport(data))).toBe("/admin/review?saved=suspended");
    } finally {
      vi.unstubAllGlobals();
      if (previousScope === undefined) delete process.env.GSR_EMAIL_SCOPE;
      else process.env.GSR_EMAIL_SCOPE = previousScope;
      if (previousKey === undefined) delete process.env.RESEND_API_KEY;
      else process.env.RESEND_API_KEY = previousKey;
    }
    const opened = await prisma.conductCase.findFirst({ where: { flagId: flag.id } });
    expect(opened?.noticeSentAt).toBeTruthy();
    expect(opened?.noticeDeliveredAt).toBeTruthy();
    expect(opened!.defenseDueAt!.getTime() - opened!.noticeDeliveredAt!.getTime()).toBeGreaterThan((DEFAULT_DEFENSE_DAYS - 1) * 86_400_000);
    const later = new Date(opened!.noticeDeliveredAt!.getTime() + 3 * 86_400_000);
    await deliverConductNotice(opened!.id, later);
    const still = await prisma.conductCase.findUnique({ where: { id: opened!.id } });
    expect(still?.noticeDeliveredAt?.toISOString()).toBe(opened!.noticeDeliveredAt!.toISOString());
    expect(still?.defenseDueAt?.toISOString()).toBe(opened!.defenseDueAt!.toISOString());
  });

  it("keeps a decided conduct case after the user row is deleted", async () => {
    if (!prisma) return;
    const user = await prisma.user.create({
      data: { email: `${prefix}-gone@example.com`, name: "Gone", passwordHash: hashSync("x", 4) },
    });
    const row = await prisma.conductCase.create({
      data: {
        userId: user.id,
        subjectUserId: user.id,
        status: "DECIDED",
        decision: "BAN",
        decisionReason: "The defense was read.",
        decidedAt: new Date(),
      },
    });
    await prisma.user.delete({ where: { id: user.id } });
    const kept = await prisma.conductCase.findUnique({ where: { id: row.id } });
    expect(kept?.userId).toBeNull();
    expect(kept?.subjectUserId).toBe(user.id);
    expect(kept?.decisionReason).toBe("The defense was read.");
    await prisma.conductCase.delete({ where: { id: row.id } });
  });

  it("archives an open case when the account is deleted during the window", async () => {
    if (!prisma) return;
    const user = await prisma.user.create({
      data: { email: `${prefix}-archive@example.com`, name: "Ada", passwordHash: hashSync("x", 4) },
    });
    const row = await prisma.conductCase.create({
      data: { userId: user.id, subjectUserId: user.id, status: "DEFENSE", defenseDueAt: null },
    });
    await eraseAccount(user.id);
    const kept = await prisma.conductCase.findUnique({ where: { id: row.id } });
    expect(kept?.status).toBe("ARCHIVED");
    expect(kept?.userId).toBeNull();
    expect(kept?.subjectUserId).toBe(user.id);
    expect(await prisma.user.findUnique({ where: { id: user.id } })).toBeNull();
    await prisma.conductCase.delete({ where: { id: row.id } });
  });

  it("records an overdue deletion request on the compliance cron and leaves a newer one", async () => {
    if (!prisma) return;
    const user = await prisma.user.create({
      data: { email: `${prefix}-privacy@example.com`, name: "Ada", passwordHash: hashSync("x", 4) },
    });
    const old = await prisma.dataRequest.create({
      data: { userId: user.id, kind: "DELETION", createdAt: new Date(Date.now() - 16 * 86_400_000) },
    });
    const recent = await prisma.dataRequest.create({
      data: { userId: user.id, kind: "DELETION", createdAt: new Date(Date.now() - 2 * 86_400_000) },
    });
    const watched = await prisma.dataRequest.create({
      data: { userId: user.id, kind: "ACCESS", createdAt: new Date(Date.now() - 12 * 86_400_000) },
    });
    const correction = await prisma.dataRequest.create({
      data: { userId: user.id, kind: "CORRECTION", createdAt: new Date(Date.now() - 16 * 86_400_000) },
    });
    const previous = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "rite-cron-secret";
    const ran = await complianceCron(
      new Request("http://localhost/api/cron/compliance", { headers: { authorization: "Bearer rite-cron-secret" } }),
    );
    const body = (await ran.json()) as { overdueRequests: number };
    expect(body.overdueRequests).toBeGreaterThanOrEqual(1);
    expect((await prisma.dataRequest.findUnique({ where: { id: old.id } }))?.overdueRecordedAt).toBeTruthy();
    expect((await prisma.dataRequest.findUnique({ where: { id: recent.id } }))?.overdueRecordedAt).toBeNull();
    expect((await prisma.dataRequest.findUnique({ where: { id: watched.id } }))?.overdueRecordedAt).toBeNull();
    expect((await prisma.dataRequest.findUnique({ where: { id: correction.id } }))?.overdueRecordedAt).toBeTruthy();
    if (previous === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previous;
  });
});

describe("removal log", () => {
  it("is not updated or deleted by application code", async () => {
    const roots = ["app", "lib"];
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, name.name);
        if (name.isDirectory()) walk(path);
        else if (name.name.endsWith(".ts") || name.name.endsWith(".tsx")) {
          const source = readFileSync(path, "utf8");
          if (/entryRemoval\.(update|updateMany|delete|deleteMany)/.test(source) && !path.endsWith("lib/entry-removal.ts")) hits.push(path);
        }
      }
    };
    for (const root of roots) walk(root);
    expect(hits).toEqual([]);
    const schema = readFileSync("prisma/schema.prisma", "utf8");
    const block = schema.slice(schema.indexOf("model EntryRemoval"), schema.indexOf("model AccountErasure"));
    expect(block).not.toContain("onDelete");
    expect(block).not.toContain("@relation");
    expect(block).toContain("decisionNote");
    const conduct = schema.slice(schema.indexOf("model ConductCase"), schema.indexOf("enum DataRequestKind"));
    expect(conduct).toContain("onDelete: SetNull");
    expect(conduct).toContain("subjectUserId");
    expect(conduct).not.toContain("Cascade");
    const kept = await prisma?.entryRemoval.create({
      data: {
        entryId: "append-only-future",
        removedById: "desk-id",
        reason: "Underage",
        detail: "",
        retainUntil: new Date(Date.now() + 86_400_000),
      },
    });
    if (!prisma || !kept) return;
    await expect(prisma.entryRemoval.update({ where: { id: kept.id }, data: { reason: "changed" } })).rejects.toThrow();
    await expect(prisma.entryRemoval.delete({ where: { id: kept.id } })).rejects.toThrow();
    const { purgeExpiredRemovalLogs, removalRetainUntil } = await import("@/lib/entry-removal");
    const decided = new Date("2027-03-01T12:00:00.000Z");
    const until = removalRetainUntil(decided);
    expect(until.toISOString()).toBe("2032-03-01T12:00:00.000Z");
    const elapsed = new Date(Date.now() - 86_400_000);
    const due = await prisma.entryRemoval.create({
      data: {
        entryId: "append-only-due",
        removedById: "desk-id",
        reason: "Underage",
        detail: "",
        decisionNote: "five years",
        contentSha256: "due-hash",
        retainUntil: elapsed,
        purgeAfter: elapsed,
      },
    });
    expect(await purgeExpiredRemovalLogs(new Date(elapsed.getTime() - 1000))).toBeGreaterThanOrEqual(0);
    expect(await prisma.entryRemoval.findUnique({ where: { id: due.id } })).toBeTruthy();
    const holder = await prisma.user.create({
      data: { email: `${prefix}-hold@example.com`, name: "Hold", passwordHash: hashSync("x", 4) },
    });
    const held = await prisma.entryRemoval.create({
      data: {
        entryId: "append-only-open",
        removedById: "desk-id",
        reason: "Underage",
        detail: "",
        contentSha256: "open-hash",
        retainUntil: elapsed,
        purgeAfter: elapsed,
      },
    });
    await prisma.conductCase.create({
      data: { subjectUserId: holder.id, entryId: held.entryId, status: "OPEN", charge: "other" },
    });
    const removedCount = await purgeExpiredRemovalLogs(new Date());
    expect(removedCount).toBeGreaterThanOrEqual(1);
    expect(await prisma.entryRemoval.findUnique({ where: { id: due.id } })).toBeNull();
    expect(await prisma.entryRemoval.findUnique({ where: { id: held.id } })).toBeTruthy();
    expect(await prisma.entryRemoval.findUnique({ where: { id: kept.id } })).toBeTruthy();
    await prisma.conductCase.deleteMany({ where: { entryId: held.entryId } });
    await prisma.entryRemoval.delete({ where: { id: held.id } });
  });

  it("deletes a past removal in UTC when the session timezone is São Paulo", async () => {
    if (!prisma) return;
    const past = await prisma.entryRemoval.create({
      data: {
        entryId: `${prefix}-tz-past`,
        removedById: "desk-id",
        reason: "Underage",
        detail: "",
        retainUntil: new Date(Date.now() - 60 * 60 * 1000),
      },
    });
    const future = await prisma.entryRemoval.create({
      data: {
        entryId: `${prefix}-tz-future`,
        removedById: "desk-id",
        reason: "Underage",
        detail: "",
        retainUntil: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`SET LOCAL TIME ZONE 'America/Sao_Paulo'`);
      const zone = await tx.$queryRaw<Array<{ tz: string }>>`SELECT current_setting('TIMEZONE') AS tz`;
      expect(zone[0]?.tz).toBe("America/Sao_Paulo");
      await tx.entryRemoval.delete({ where: { id: past.id } });
    });
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SET LOCAL TIME ZONE 'America/Sao_Paulo'`);
        await tx.entryRemoval.delete({ where: { id: future.id } });
      }),
    ).rejects.toThrow();
    expect(await prisma.entryRemoval.findUnique({ where: { id: past.id } })).toBeNull();
    expect(await prisma.entryRemoval.findUnique({ where: { id: future.id } })).toBeTruthy();
    await prisma.$executeRawUnsafe(`ALTER TABLE "EntryRemoval" DISABLE TRIGGER entry_removal_guard`);
    try {
      await prisma.entryRemoval.delete({ where: { id: future.id } });
    } finally {
      await prisma.$executeRawUnsafe(`ALTER TABLE "EntryRemoval" ENABLE TRIGGER entry_removal_guard`);
    }
  });
});
