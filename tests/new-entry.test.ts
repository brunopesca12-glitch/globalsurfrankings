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

import { submitEntry } from "@/app/actions/entry";
import { loadHeaderViewer } from "@/lib/header-viewer";
import { ensureWeeklyQueue, readWeeklyQueue } from "@/lib/judge-queue";

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `entry-test-${Date.now()}`;

describe.skipIf(!local)("a new surfer can enter a wave", () => {
  afterAll(async () => {
    if (!prisma) return;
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
});
