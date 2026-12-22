import { afterAll, describe, expect, it, vi } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { deriveLeaderboard } from "@/lib/leaderboard";
import { removalCaseId } from "@/lib/subranking-removal";

/**
 * Art. 22 §1–§3 on Postgres. Pool Ride · Men's Open only. No video file, so nothing is mirrored or flipped.
 * The sub-ranking is the hashtag filter of that board. The integral is the same placed wave without the filter.
 */
const session = vi.hoisted(() => ({ userId: "", role: "ATHLETE" as "ATHLETE" | "ADMIN" }));

vi.mock("next/cache", () => ({ revalidatePath: () => undefined, revalidateTag: () => undefined }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, set: () => undefined }),
  headers: async () => new Headers(),
}));
vi.mock("@/lib/auth", () => ({
  auth: async () => (session.userId ? { user: { id: session.userId, role: session.role, amr: session.role === "ADMIN" ? "passkey" : undefined } } : null),
}));

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
if (process.env.CI && !local) throw new Error("CI integration tests need Postgres at localhost.");
const prisma = local ? new PrismaClient() : null;
const stamp = Date.now();
const prefix = `srm${stamp}`;
const password = hashSync("subranking-removal-test-only", 4);
let tagCursor = stamp % 1_000_000;

type Person = { userId: string; athleteId: string; name: string; place: number; entryId: string };

async function seasonBoard() {
  const db = prisma!;
  const season = await db.season.upsert({
    where: { vintage: 2027 },
    update: { countsForRanking: true },
    create: {
      vintage: 2027,
      name: "Season One",
      startsOn: new Date("2027-01-01"),
      endsOn: new Date("2027-10-31"),
      ageAsOf: new Date("2027-10-31"),
      countsForRanking: true,
    },
  });
  const theme = await db.theme.upsert({
    where: { seasonId_slug: { seasonId: season.id, slug: "pool-tube" } },
    update: {},
    create: {
      seasonId: season.id,
      slug: "pool-tube",
      name: "Pool Ride",
      namePt: "Pool Ride",
      finaleOn: new Date("2027-10-31"),
      sortOrder: 7,
      open: true,
      junior: false,
      masters40: false,
      masters50: false,
      oceanOnly: false,
      poolOnly: true,
    },
  });
  const board = await db.board.upsert({
    where: { themeId_category_sex: { themeId: theme.id, category: "OPEN", sex: "M" } },
    update: {},
    create: { themeId: theme.id, category: "OPEN", sex: "M" },
  });
  return { seasonId: season.id, themeId: theme.id, boardId: board.id };
}

async function person(name: string, tag: string, withWave: boolean): Promise<Person> {
  const db = prisma!;
  const { seasonId, themeId, boardId } = await seasonBoard();
  const slug = `${prefix}-${name}-${tag}`;
  const user = await db.user.create({
    data: {
      email: `${slug}@example.com`,
      name,
      passwordHash: password,
      role: "ATHLETE",
      birthDate: new Date("1990-04-04"),
      athlete: {
        create: {
          displayName: name,
          slug,
          sex: "M",
          birthDate: new Date("1990-04-04"),
          country: "BR",
          verification: "VERIFIED",
          hashtags: [tag],
        },
      },
    },
    include: { athlete: true },
  });
  const athleteId = user.athlete!.id;
  if (!withWave) return { userId: user.id, athleteId, name, place: 0, entryId: "" };
  const taken = new Set(
    (await db.placement.findMany({ where: { boardId }, select: { place: true } })).map((row) => row.place),
  );
  let place = 1;
  while (taken.has(place)) place += 1;
  const entry = await db.entry.create({
    data: {
      athleteId,
      themeId,
      seasonId,
      environment: "POOL",
      videoUrl: `/media/entries/${slug}`,
      spot: "Pool",
      isoYear: 2027,
      isoWeek: 10,
      tollCents: 0,
      status: "PLACED",
      category: "OPEN",
      sex: "M",
      createdAt: new Date("2027-03-08T15:00:00.000Z"),
    },
  });
  await db.placement.create({ data: { boardId, entryId: entry.id, athleteId, place } });
  return { userId: user.id, athleteId, name, place, entryId: entry.id };
}

async function group(count: number, withWave = true) {
  const tag = `${prefix}${tagCursor++}`;
  const people: Person[] = [];
  for (let i = 0; i < count; i++) people.push(await person(`m${i}`, tag, withWave));
  return { tag, people };
}

function asUser(person: Person, role: "ATHLETE" | "ADMIN" = "ATHLETE") {
  session.userId = person.userId;
  session.role = role;
}

describe.skipIf(!local)("Art. 22 sub-ranking removal on Postgres", () => {
  afterAll(async () => {
    if (!prisma) return;
    await prisma.placement.deleteMany({ where: { athlete: { slug: { startsWith: prefix } } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("drops the tag at 3 distinct marks, keeps the wave on the integral, and refuses a self mark and a second mark", async () => {
    const { markSubRankingMember } = await import("@/app/actions/subranking-removal");
    const { getEditionBoard, getSeasonRankings } = await import("@/lib/data");
    const { tag, people } = await group(5);
    const [target, a, b, c] = people;
    delete process.env.GSR_STAGING_RANKING_SEASON_ZERO;

    asUser(target);
    expect(await markSubRankingMember(tag, target!.athleteId)).toEqual({ ok: false, error: "self" });
    expect(await prisma!.subRankingMark.count({ where: { tag, markerId: target!.athleteId } })).toBe(0);

    asUser(a!);
    expect(await markSubRankingMember(tag, target!.athleteId)).toEqual({ ok: true, fell: false });
    expect(await markSubRankingMember(tag, target!.athleteId)).toEqual({ ok: false, error: "already" });
    expect(await prisma!.subRankingMark.count({ where: { tag, targetId: target!.athleteId, retiredAt: null } })).toBe(1);

    asUser(b!);
    expect(await markSubRankingMember(tag, target!.athleteId)).toEqual({ ok: true, fell: false });
    expect((await prisma!.athlete.findUnique({ where: { id: target!.athleteId } }))?.hashtags).toContain(tag);

    asUser(c!);
    expect(await markSubRankingMember(tag, target!.athleteId)).toEqual({ ok: true, fell: true });
    const athlete = await prisma!.athlete.findUnique({ where: { id: target!.athleteId } });
    expect(athlete?.hashtags).not.toContain(tag);
    const placement = await prisma!.placement.findUnique({ where: { entryId: target!.entryId } });
    expect(placement?.place).toBe(target!.place);
    expect((await prisma!.entry.findUnique({ where: { id: target!.entryId } }))?.status).toBe("PLACED");

    const board = await getEditionBoard("pool-tube", "OPEN", "M");
    const placed = board?.placed.find((row) => row.athlete.id === target!.athleteId);
    expect(placed?.place).toBe(target!.place);
    const sub = deriveLeaderboard(
      (board?.placed ?? []).map((row) => ({ athleteId: row.athlete.id, place: row.place, hashtags: row.athlete.hashtags })),
      tag,
    );
    expect(sub.map((row) => row.athleteId)).not.toContain(target!.athleteId);
    const integral = (await getSeasonRankings()).get("pool-tube:OPEN:M");
    expect(integral?.get(target!.athleteId)?.points).toBeGreaterThan(0);
    expect(integral?.get(target!.athleteId)?.hashtags).not.toContain(tag);
  });

  it("uses a majority when the sub-ranking has fewer than 5 members", async () => {
    const { markSubRankingMember } = await import("@/app/actions/subranking-removal");
    const { tag, people } = await group(3);
    const [target, a, b] = people;
    asUser(a!);
    expect(await markSubRankingMember(tag, target!.athleteId)).toEqual({ ok: true, fell: false });
    asUser(b!);
    expect(await markSubRankingMember(tag, target!.athleteId)).toEqual({ ok: true, fell: true });
    expect((await prisma!.athlete.findUnique({ where: { id: target!.athleteId } }))?.hashtags).not.toContain(tag);
  });

  it("does not let one of two members remove the other, and a member with no wave cannot mark", async () => {
    const { markSubRankingMember } = await import("@/app/actions/subranking-removal");
    const { tag, people } = await group(2);
    asUser(people[1]!);
    expect(await markSubRankingMember(tag, people[0]!.athleteId)).toEqual({ ok: true, fell: false });
    expect((await prisma!.athlete.findUnique({ where: { id: people[0]!.athleteId } }))?.hashtags).toContain(tag);

    const quiet = await person("quiet", tag, false);
    asUser(quiet);
    expect(await markSubRankingMember(tag, people[0]!.athleteId)).toEqual({ ok: false, error: "no-wave" });
  });

  it("refuses a self re-tag, then restores the tag on appeal and records it in the public log", async () => {
    const { markSubRankingMember, requestSubRankingAppeal, decideSubRankingAppeal, appointSubRankingKeeperAction } = await import(
      "@/app/actions/subranking-removal"
    );
    const { createSubRanking } = await import("@/app/actions/subranking-picks");
    const { updateProfile } = await import("@/app/actions/profile");
    const { tag, people } = await group(3);
    const [target, a, b] = people;
    asUser(a!);
    await markSubRankingMember(tag, target!.athleteId);
    asUser(b!);
    expect(await markSubRankingMember(tag, target!.athleteId)).toEqual({ ok: true, fell: true });

    asUser(target!);
    expect(await createSubRanking(tag)).toEqual({ ok: false, error: "removed" });
    const blocked = new FormData();
    blocked.set("displayName", target!.name);
    blocked.set("city", "Santos");
    blocked.set("club", "");
    blocked.set("bio", "");
    blocked.set("hashtags", `${tag}, otherpool`);
    blocked.set("locale", "en");
    const refused = await updateProfile({ error: null, saved: false }, blocked);
    expect(refused.saved).toBe(false);
    expect(refused.error).toContain("cannot put it back");
    expect((await prisma!.athlete.findUnique({ where: { id: target!.athleteId } }))?.hashtags).not.toContain(tag);

    const other = new FormData();
    other.set("displayName", target!.name);
    other.set("city", "Santos");
    other.set("club", "");
    other.set("bio", "");
    other.set("hashtags", "otherpool");
    other.set("locale", "en");
    expect(await updateProfile({ error: null, saved: false }, other)).toEqual({ error: null, saved: true });
    expect((await prisma!.athlete.findUnique({ where: { id: target!.athleteId } }))?.hashtags).toEqual(["otherpool"]);

    expect(await requestSubRankingAppeal(tag, "I do belong.")).toEqual({ ok: true, already: false });
    const keeper = await prisma!.user.create({
      data: {
        email: `${prefix}-keeper-${tag}@example.com`,
        name: "Keeper",
        passwordHash: password,
        role: "ADMIN",
        birthDate: new Date("1988-01-01"),
      },
    });
    session.userId = keeper.id;
    session.role = "ADMIN";
    expect(await appointSubRankingKeeperAction(tag, keeper.id)).toEqual({ ok: true });
    const minorKeeper = await prisma!.user.create({
      data: {
        email: `${prefix}-minor-keeper-${tag}@example.com`,
        name: "Minor keeper",
        passwordHash: password,
        role: "ADMIN",
        birthDate: new Date("2012-01-01"),
      },
    });
    expect(await appointSubRankingKeeperAction(tag, minorKeeper.id)).toEqual({ ok: false, error: "missing" });
    expect(
      await decideSubRankingAppeal({
        tag,
        athleteId: target!.athleteId,
        outcome: "restore",
        badFaithAthleteIds: [a!.athleteId, "not-a-marker"],
      }),
    ).toEqual({ ok: true });

    const restored = await prisma!.athlete.findUnique({ where: { id: target!.athleteId } });
    expect(restored?.hashtags[0]).toBe(tag);
    expect(restored?.hashtags).toContain("otherpool");
    const removal = await prisma!.subRankingRemoval.findUnique({ where: { tag_athleteId: { tag, athleteId: target!.athleteId } } });
    expect(removal?.decision).toBe("tag-restored");
    expect(removal?.restoredAt).toBeTruthy();
    expect(await prisma!.subRankingMark.count({ where: { tag, targetId: target!.athleteId, retiredAt: null } })).toBe(0);
    const ban = await prisma!.subRankingMarkingBan.findUnique({ where: { tag_athleteId: { tag, athleteId: a!.athleteId } } });
    expect(ban?.revokedById).toBe(keeper.id);
    expect(await prisma!.subRankingMarkingBan.findUnique({ where: { tag_athleteId: { tag, athleteId: b!.athleteId } } })).toBeNull();

    const rows = await prisma!.$queryRaw<{ content: string }[]>`
      SELECT "content" FROM "PublicLogEvent"
      WHERE "type"::text = 'decision' AND "content" LIKE ${`%${removalCaseId(tag, target!.athleteId)}%`}`;
    expect(rows).toHaveLength(1);
    const logged = JSON.parse(rows[0]!.content) as { case: string; decision: string; badFaith: string[]; keeper: string };
    expect(logged.case).toBe(removalCaseId(tag, target!.athleteId));
    expect(logged.decision).toBe("tag-restored");
    expect(logged.keeper).toBe(keeper.id);
    expect(logged.badFaith).toEqual([a!.athleteId]);
    expect(logged.badFaith).not.toContain("not-a-marker");

    asUser(a!);
    expect(await markSubRankingMember(tag, target!.athleteId)).toEqual({ ok: false, error: "no-right" });
    asUser(b!);
    expect(await markSubRankingMember(tag, target!.athleteId)).toEqual({ ok: true, fell: false });
    expect((await prisma!.athlete.findUnique({ where: { id: target!.athleteId } }))?.hashtags).toContain(tag);
    expect((await prisma!.placement.findUnique({ where: { entryId: target!.entryId } }))?.place).toBe(target!.place);
  });
});
