import { afterAll, describe, expect, it, vi } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const session = vi.hoisted(() => ({ id: "" }));

vi.mock("@/lib/auth", () => ({
  auth: async () => (session.id ? { user: { id: session.id } } : null),
}));

vi.mock("@/lib/video-frames", () => ({
  FrameSampleError: class FrameSampleError extends Error {},
  sampleFrames: async () => ({ hashes: ["abc"], jpegs: [], probeText: "", duration: null }),
}));

vi.mock("@/lib/strip-metadata", () => ({
  stripContainerMetadata: async () => null,
}));

vi.mock("next/cache", () => ({
  revalidatePath: () => undefined,
}));

vi.mock("next/navigation", () => ({
  redirect: () => {
    throw new Error("REDIRECT");
  },
}));

import { readFileSync } from "node:fs";
import { submitEntry } from "@/app/actions/entry";
import { DUPLICATE_MESSAGE } from "@/lib/duplicates";
import { loadHeaderViewer } from "@/lib/header-viewer";
import { ensureWeeklyQueue, readWeeklyQueue } from "@/lib/judge-queue";
import { sha256Hex } from "@/lib/video-bytes";

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `entry-test-${Date.now()}`;

describe.skipIf(!local)("a new surfer can enter a wave", () => {
  afterAll(async () => {
    if (!prisma) return;
    await prisma.$executeRawUnsafe(`ALTER TABLE "EntryRemoval" DISABLE TRIGGER entry_removal_guard`);
    await prisma.entryRemoval.deleteMany({ where: { entryId: { startsWith: prefix } } });
    await prisma.$executeRawUnsafe(`ALTER TABLE "EntryRemoval" ENABLE TRIGGER entry_removal_guard`);
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("saves the row before judging ballots are opened", async () => {
    if (!prisma) return;
    const season = await prisma.season.findUnique({ where: { vintage: 2027 }, include: { themes: true } });
    expect(season?.themes.some((theme) => theme.slug === "best-tube")).toBe(true);

    const user = await prisma.user.create({
      data: {
        email: `${prefix}@example.com`,
        name: "New",
        passwordHash: hashSync("new-entry-test-only", 4),
        role: "ATHLETE",
        athlete: {
          create: {
            displayName: "New",
            slug: prefix,
            sex: "M",
            birthDate: new Date("1996-04-04"),
            country: "BR",
            verification: "VERIFIED",
            hashtags: [],
          },
        },
      },
    });
    const other = await prisma.user.create({
      data: {
        email: `${prefix}-other@example.com`,
        name: "Other",
        passwordHash: hashSync("new-entry-test-only", 4),
        role: "ATHLETE",
        athlete: {
          create: {
            displayName: "Other",
            slug: `${prefix}-other`,
            sex: "W",
            birthDate: new Date("1994-04-04"),
            country: "BR",
            verification: "VERIFIED",
            hashtags: [],
          },
        },
      },
      include: { athlete: true },
    });
    const theme = season!.themes.find((item) => item.slug === "best-tube")!;
    await prisma.entry.create({
      data: {
        athleteId: other.athlete!.id,
        themeId: theme.id,
        seasonId: season!.id,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/new-entry/${prefix}`,
        isoYear: 2026,
        isoWeek: 1,
        tollCents: 0,
        status: "SUBMITTED",
        category: "OPEN",
        sex: "W",
      },
    });
    session.id = user.id;
    const header = await loadHeaderViewer();
    const enterQueue = await readWeeklyQueue(user.id);
    expect(header.signedIn).toBe(true);
    expect(enterQueue.pending).toBe(0);
    expect(await prisma.ballot.count({ where: { userId: user.id } })).toBe(0);

    const bytes = new Uint8Array(16);
    bytes[4] = 102;
    bytes[5] = 116;
    bytes[6] = 121;
    bytes[7] = 112;
    const form = new FormData();
    form.set("video", new File([bytes], "wave.mp4", { type: "video/mp4" }));
    form.set("theme", "best-tube");
    form.set("environment", "OCEAN");
    form.set("unpublished", "on");
    form.set("surfer", "on");
    form.set("filmer", "on");
    form.set("terms", "on");
    form.set("locale", "en");

    await submitEntry({ error: null }, form).catch((error: unknown) => {
      if (error instanceof Error && error.message === "REDIRECT") return;
      throw error;
    });

    const saved = await prisma.entry.count({ where: { athlete: { userId: user.id } } });
    expect(saved).toBe(1);
    const queue = await ensureWeeklyQueue(user.id);
    expect(queue.pending).toBeGreaterThan(0);
  });

  it("refuses the same picture from another account while the ban hash is inside retainUntil", async () => {
    if (!prisma) return;
    const source = readFileSync("app/actions/entry.ts", "utf8");
    const query = source.slice(source.indexOf("entryRemoval.findMany"), source.indexOf("entryRemoval.findMany") + 280);
    expect(query).toContain("contentSha256: true");
    expect(query).toContain("publicSha256: true");
    expect(query).toContain("frameHashes: true");
    expect(query).not.toContain("reason");
    expect(query).not.toContain("decisionNote");
    expect(query).not.toContain("detail");

    const bytes = new Uint8Array(32);
    bytes[4] = 102;
    bytes[5] = 116;
    bytes[6] = 121;
    bytes[7] = 112;
    bytes.set(new TextEncoder().encode(prefix).slice(0, 16), 8);
    const hash = sha256Hex(bytes);
    const gone = await prisma.user.create({
      data: {
        email: `${prefix}-gone@example.com`,
        name: "Gone",
        passwordHash: hashSync("new-entry-test-only", 4),
        bannedAt: new Date(),
      },
    });
    const log = await prisma.entryRemoval.create({
      data: {
        entryId: `${prefix}-banned-wave`,
        removedById: "desk",
        reason: "Wave fraud",
        detail: "",
        decisionNote: "SECRET-NOTE-do-not-leak",
        retainUntil: new Date(Date.now() + 5 * 86_400_000),
        purgeAfter: new Date(Date.now() + 5 * 86_400_000),
        contentSha256: hash,
        publicSha256: hash,
        frameHashes: ["abc"],
      },
    });
    await prisma.user.delete({ where: { id: gone.id } });

    const again = await prisma.user.create({
      data: {
        email: `${prefix}-again@example.com`,
        name: "Again",
        passwordHash: hashSync("new-entry-test-only", 4),
        athlete: {
          create: {
            displayName: "Again",
            slug: `${prefix}-again`,
            sex: "M",
            birthDate: new Date("1996-04-04"),
            country: "BR",
            verification: "VERIFIED",
            hashtags: [],
          },
        },
      },
    });
    session.id = again.id;
    const form = new FormData();
    form.set("video", new File([bytes], "wave.mp4", { type: "video/mp4" }));
    form.set("theme", "best-tube");
    form.set("environment", "OCEAN");
    form.set("unpublished", "on");
    form.set("surfer", "on");
    form.set("filmer", "on");
    form.set("terms", "on");
    form.set("locale", "en");
    const refused = await submitEntry({ error: null }, form);
    expect(refused).toEqual({ error: DUPLICATE_MESSAGE.exact });
    expect(JSON.stringify(refused)).not.toContain("SECRET-NOTE-do-not-leak");
    expect(await prisma.entry.count({ where: { athlete: { userId: again.id } } })).toBe(0);

    await prisma.$executeRawUnsafe(`ALTER TABLE "EntryRemoval" DISABLE TRIGGER entry_removal_guard`);
    try {
      await prisma.entryRemoval.update({
        where: { id: log.id },
        data: { retainUntil: new Date(Date.now() - 86_400_000), purgeAfter: new Date(Date.now() - 86_400_000) },
      });
    } finally {
      await prisma.$executeRawUnsafe(`ALTER TABLE "EntryRemoval" ENABLE TRIGGER entry_removal_guard`);
    }
    await submitEntry({ error: null }, form).catch((error: unknown) => {
      if (error instanceof Error && error.message === "REDIRECT") return;
      throw error;
    });
    expect(await prisma.entry.count({ where: { athlete: { userId: again.id }, contentSha256: hash } })).toBe(1);
  });
});
