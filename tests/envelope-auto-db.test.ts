import type { ReactNode } from "react";
import { createElement } from "react";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { renderToReadableStream } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { isoWeek } from "@/lib/iso-week";
import { ffmpegPath } from "@/lib/video-frames";

/**
 * Bruno 12/12 16:15 against real Postgres: a cleared wave is enveloped by the platform (real ffmpeg render, synthetic clip),
 * envelopedPath is filled, My Waves plays the real envelope, a ranked wave downloads it, and the judges' original is untouched.
 * Pool Ride · Men's Open only, synthetic names and clips. The Blob store is an in-memory stand-in (no token in tests).
 */
const session = vi.hoisted(() => ({ userId: "", role: "ATHLETE" }));
const blobs = vi.hoisted(() => new Map<string, Uint8Array>());
const scheduled = vi.hoisted(() => [] as Array<() => unknown>);

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
  usePathname: () => "/my-waves",
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { ...props, href }, children),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, set: () => undefined }),
  headers: async () => new Headers(),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (task: () => unknown) => {
    scheduled.push(task);
  },
}));
vi.mock("@/lib/auth", () => ({
  auth: async () => (session.userId ? { user: { id: session.userId, role: session.role } } : null),
}));
vi.mock("@/lib/locale", () => ({ getLocale: async () => "en" }));
vi.mock("@/lib/private-blob", async (original) => ({
  ...(await original<typeof import("@/lib/private-blob")>()),
  streamPrivateBlob: async (pathname: string, mime: string) => {
    const bytes = blobs.get(pathname);
    if (!bytes) return null;
    return new Response(Buffer.from(bytes), { status: 200, headers: { "Content-Type": mime, "Content-Length": String(bytes.byteLength) } });
  },
}));

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
if (process.env.CI && !local) throw new Error("CI integration tests need Postgres at localhost.");
const prisma = local ? new PrismaClient() : null;
const stamp = Date.now();
const prefix = `envauto-${stamp}`;
const NOW = "2026-12-12T19:00:00.000Z";
const password = hashSync("envelope-auto-test-only", 4);
const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

function syntheticClip(seconds: number): Uint8Array {
  const dir = mkdtempSync(path.join(tmpdir(), "gsr-envauto-"));
  try {
    const out = path.join(dir, "clip.mp4");
    const done = spawnSync(ffmpegPath(), [
      "-hide_banner", "-loglevel", "error", "-y",
      "-f", "lavfi", "-i", `color=c=0x808080:s=640x360:r=30:d=${seconds}`,
      "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out,
    ]);
    if (done.status !== 0) throw new Error(done.stderr.toString());
    return new Uint8Array(readFileSync(out));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function renderMyWaves(): Promise<string> {
  const { default: Page } = await import("@/app/my-waves/page");
  const stream = await renderToReadableStream(await Page({}));
  await stream.allReady;
  return new Response(stream).text();
}

describe.skipIf(!local)("automatic envelope on Postgres (Bruno 12/12 16:15)", () => {
  const previousNow = process.env.GSR_TEST_NOW;
  const ids: Record<string, string> = {};
  let clip: Uint8Array;
  let count = 0;

  async function deps(overrides: Partial<import("@/lib/envelope-job").EnvelopeDeps> = {}) {
    const { defaultEnvelopeDeps } = await import("@/lib/envelope-job");
    const { renderEnvelope } = await import("@/lib/envelope-render");
    return {
      ...defaultEnvelopeDeps,
      render: (bytes: Uint8Array | { url: string }, caption: Parameters<typeof renderEnvelope>[1], spec: Parameters<typeof renderEnvelope>[2]) =>
        renderEnvelope(bytes, caption, spec, { preset: "ultrafast" }),
      store: async (entryId: string, bytes: Uint8Array, mark = "-read15") => {
        count += 1;
        const pathname = `enveloped/${entryId}${mark}-t${count}.mp4`;
        blobs.set(pathname, bytes);
        return pathname;
      },
      remove: async (pathname: string) => {
        blobs.delete(pathname);
      },
      ...overrides,
    };
  }

  beforeAll(async () => {
    process.env.GSR_TEST_NOW = NOW;
    clip = syntheticClip(3);
    const db = prisma!;
    const season = await db.season.upsert({
      where: { vintage: 2026 },
      update: {},
      create: {
        vintage: 2026,
        name: "Preseason 2026",
        startsOn: new Date("2026-12-01"),
        endsOn: new Date("2026-12-31"),
        ageAsOf: new Date("2026-12-31"),
        countsForRanking: false,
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
        masters40: true,
        masters50: false,
        oceanOnly: false,
        poolOnly: true,
      },
    });
    const user = await db.user.create({
      data: {
        email: `${prefix}-qa@example.com`,
        name: "Synthetic QA",
        passwordHash: password,
        role: "ATHLETE",
        birthDate: new Date("1990-04-04"),
        athlete: {
          create: {
            displayName: "Synthetic QA",
            slug: `${prefix}-qa`,
            sex: "M",
            birthDate: new Date("1990-04-04"),
            country: "BR",
            verification: "VERIFIED",
          },
        },
      },
      include: { athlete: true },
    });
    ids.user = user.id;
    const week = isoWeek(new Date(NOW));
    const entry = async (n: number, status: "SUBMITTED" | "PLACED", reviewStatus: "CLEAR" | "PENDING_REVIEW") => {
      const created = await db.entry.create({
        data: {
          athleteId: user.athlete!.id,
          themeId: theme.id,
          seasonId: season.id,
          environment: "POOL",
          videoUrl: "/media/entries/pending",
          spot: "Synthetic Pool",
          isoYear: week.isoYear,
          isoWeek: week.isoWeek - n,
          tollCents: 0,
          status,
          reviewStatus,
          category: "OPEN",
          sex: "M",
        },
      });
      await db.entry.update({ where: { id: created.id }, data: { videoUrl: `/media/entries/${created.id}` } });
      await db.entryMedia.create({ data: { entryId: created.id, mimeType: "video/mp4", bytes: Buffer.from(clip) } });
      return created.id;
    };
    ids.cleared = await entry(0, "SUBMITTED", "CLEAR");
    ids.held = await entry(1, "SUBMITTED", "PENDING_REVIEW");
    ids.ranked = await entry(2, "PLACED", "CLEAR");
    ids.failing = await entry(3, "SUBMITTED", "CLEAR");
    session.userId = ids.user;
  }, 60_000);

  afterAll(async () => {
    if (previousNow == null) delete process.env.GSR_TEST_NOW;
    else process.env.GSR_TEST_NOW = previousNow;
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("before the render, My Waves says the envelope is being prepared (no CSS stand-in) and schedules the render after the response", async () => {
    scheduled.length = 0;
    const html = await renderMyWaves();
    expect(html).toContain('data-status="awaiting" data-playback="preparing"');
    expect(html).toContain("Your enveloped wave is being prepared.");
    expect(html).not.toContain("my-wave-envelope-preview");
    expect(html).not.toContain("Envelope preview");
    expect(scheduled.length).toBe(2); // two cleared waves without an envelope, capped at ENVELOPE_RETRIES_PER_VISIT
  });

  it("a cleared wave: the platform renders it and fills envelopedPath; the original stays as it was", async () => {
    const { ensureEnvelope } = await import("@/lib/envelope-job");
    const before = await prisma!.entryMedia.findUnique({ where: { entryId: ids.cleared } });
    expect(await ensureEnvelope(ids.cleared, await deps())).toBe("rendered");
    const after = await prisma!.entryMedia.findUnique({ where: { entryId: ids.cleared } });
    expect(after?.envelopedPath).toMatch(/^enveloped\/[A-Za-z0-9_-]+-read15(?:-cv-[a-z-]+)?-t\d+\.mp4$/);
    const stored = blobs.get(after!.envelopedPath!)!;
    expect(Buffer.from(stored.subarray(4, 8)).toString("latin1")).toBe("ftyp");
    expect(sha(after!.bytes!)).toBe(sha(before!.bytes!));
    expect(after?.blobPath).toBe(before?.blobPath);
    const entry = await prisma!.entry.findUnique({ where: { id: ids.cleared }, select: { videoUrl: true } });
    expect(entry?.videoUrl).toBe(`/media/entries/${ids.cleared}`);
    expect(await ensureEnvelope(ids.cleared, await deps())).toBe("already");
  }, 120_000);

  it("two triggers at once render once", async () => {
    const { ensureEnvelope } = await import("@/lib/envelope-job");
    const outcomes = await Promise.all([ensureEnvelope(ids.ranked, await deps()), ensureEnvelope(ids.ranked, await deps())]);
    expect(outcomes.sort()).toEqual(["busy", "rendered"]);
    expect([...blobs.keys()].filter((key) => key.startsWith(`enveloped/${ids.ranked}-`))).toHaveLength(1);
  }, 120_000);

  it("a wave the desk still holds is not enveloped", async () => {
    const { ensureEnvelope } = await import("@/lib/envelope-job");
    expect(await ensureEnvelope(ids.held, await deps())).toBe("not-cleared");
    expect((await prisma!.entryMedia.findUnique({ where: { entryId: ids.held } }))?.envelopedPath).toBeNull();
  });

  it("a failed render releases its claim so a later trigger retries; a stale claim is taken over", async () => {
    const { ensureEnvelope, envelopeClaim, CLAIM_STALE_MS } = await import("@/lib/envelope-job");
    const failing = await deps({ render: async () => { throw new Error("synthetic failure"); } });
    expect(await ensureEnvelope(ids.failing, failing)).toBe("failed");
    expect((await prisma!.entryMedia.findUnique({ where: { entryId: ids.failing } }))?.envelopedPath).toBeNull();
    await prisma!.entryMedia.update({ where: { entryId: ids.failing }, data: { envelopedPath: envelopeClaim(Date.now() - 1000) } });
    expect(await ensureEnvelope(ids.failing, await deps())).toBe("busy");
    await prisma!.entryMedia.update({ where: { entryId: ids.failing }, data: { envelopedPath: envelopeClaim(Date.now() - CLAIM_STALE_MS - 1000) } });
    expect(await ensureEnvelope(ids.failing, await deps())).toBe("rendered");
  }, 120_000);

  it("My Waves now plays the real envelope, and the ranked wave offers DOWNLOAD / POST with name and spot", async () => {
    scheduled.length = 0;
    const html = await renderMyWaves();
    expect(html).toContain('data-status="awaiting" data-playback="enveloped"');
    expect(html).toContain(`src="/media/entries/${ids.cleared}/enveloped"`);
    expect(html).toContain('data-status="ranked" data-playback="enveloped"');
    expect(html).toContain(`href="/media/entries/${ids.cleared}/enveloped?download=1"`);
    expect(html).toContain(`href="/media/entries/${ids.ranked}/enveloped?download=1"`);
    expect(html).toContain("Share on Instagram");
    expect(html).toContain('data-testid="my-wave-download-caption"');
    expect(html).toContain("Synthetic QA");
    expect(html).toContain("Synthetic Pool");
    expect(scheduled.length).toBe(0);
  });

  it("the envelope route plays the rendered file and downloads it as an MP4 attachment", async () => {
    const { GET } = await import("@/app/media/entries/[id]/enveloped/route");
    const media = await prisma!.entryMedia.findUnique({ where: { entryId: ids.ranked } });
    const params = Promise.resolve({ id: ids.ranked });
    const play = await GET(new Request(`http://localhost/media/entries/${ids.ranked}/enveloped`), { params });
    expect(play.status).toBe(200);
    expect(play.headers.get("content-type")).toBe("video/mp4");
    const body = new Uint8Array(await play.arrayBuffer());
    expect(sha(body)).toBe(sha(blobs.get(media!.envelopedPath!)!));
    const download = await GET(new Request(`http://localhost/media/entries/${ids.ranked}/enveloped?download=1`), { params: Promise.resolve({ id: ids.ranked }) });
    expect(download.status).toBe(200);
    expect(download.headers.get("content-disposition")).toMatch(/^attachment; filename="gsr-envauto-\d+-qa-[a-z0-9-]+\.mp4"$/);
  });
});
