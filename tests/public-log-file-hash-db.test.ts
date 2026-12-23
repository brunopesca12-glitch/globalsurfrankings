import { createHash, randomBytes } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";
import { appendEvent } from "@/lib/public-log/append";
import { poolRideTheme, surfer } from "./public-log-fixtures";

vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => null) }));
const { GET } = await import("@/app/media/entries/[id]/route");

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `file-hash-log-${Date.now()}`;
const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

describe.skipIf(!local)("anyone who downloads the displayed copy finds its hash in the log (Pacote nº 4 instr. 3)", () => {
  afterAll(async () => {
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("the public media route serves bytes whose SHA-256 is the submission event's displayedSha256", async () => {
    const db = prisma!;
    const { season, theme } = await poolRideTheme(db, 2045);
    const owner = await surfer(db, prefix, "rider");
    await db.user.update({ where: { id: owner.id }, data: { publicOptIn: true } });
    const displayed = randomBytes(4096);
    const entry = await db.entry.create({
      data: {
        athleteId: owner.athlete!.id, themeId: theme.id, seasonId: season.id, environment: "POOL",
        videoUrl: "pending", isoYear: 2045, isoWeek: 5, tollCents: 0, status: "SUBMITTED", category: "OPEN", sex: "M",
        publicSha256: sha(displayed),
      },
    });
    // Same writes as app/actions/entry.ts: the displayed copy, the media link, the submission event.
    await db.$transaction(async (tx) => {
      await tx.entryMedia.create({ data: { entryId: entry.id, mimeType: "video/mp4", bytes: displayed } });
      await tx.entry.update({ where: { id: entry.id }, data: { videoUrl: `/media/entries/${entry.id}` } });
      await appendEvent(tx, "submission", {
        entry: entry.id,
        round: { isoYear: 2045, isoWeek: 5 },
        contest: { theme: theme.id, category: "OPEN", sex: "M" },
        submittedAtMs: entry.createdAt.getTime(),
        originalSha256: sha(randomBytes(8)),
        clientSha256: null,
        displayedSha256: sha(displayed),
        displayed: `/media/entries/${entry.id}`,
        declarationVersion: null,
      });
    });

    const events = await db.publicLogEvent.findMany({ where: { type: "submission" } });
    const event = events.map((row) => JSON.parse(row.content)).find((content) => content.entry === entry.id);
    // The log download stays available while the envelope is pending, so the recorded hash can be checked.
    // Public pages do not use this route for playback of a new wave that has no envelope yet.
    const response = await GET(new Request(`https://staging.example${event.displayed}`), { params: Promise.resolve({ id: entry.id }) });
    expect(response.status).toBe(200);
    const downloaded = new Uint8Array(await response.arrayBuffer());
    expect(sha(downloaded)).toBe(event.displayedSha256);
  });
});
