import { describe, expect, it, vi } from "vitest";

const removed = {
  id: "entry-removed",
  status: "REMOVED",
  videoUrl: "https://video.example/removed.mp4",
  athlete: {
    userId: "owner",
    birthDate: new Date("1990-01-01"),
    user: { accountStatus: "ACTIVE", signedUpMinor: false, publicOptIn: true },
  },
};

vi.mock("@/lib/auth", () => ({
  auth: async () => ({ user: { id: "judge", role: "ATHLETE" } }),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    entry: {
      findUnique: async () => removed,
      findFirst: async () => removed,
    },
    ballot: {
      findFirst: async () => ({
        id: "ballot",
        status: "OPEN",
        entryId: removed.id,
        lo: 0,
        hi: 1,
        boardEntryIds: [removed.id],
        entry: removed,
      }),
      findMany: async () => [],
    },
    calibrationDuel: {
      findFirst: async () => ({ id: "duel", higher: "left", leftEntry: removed, rightEntry: removed }),
    },
  },
}));

import { GET as watch } from "@/app/judge/media/watch/[entryId]/route";
import { GET as stack } from "@/app/judge/media/stack/[entryId]/route";
import { GET as side } from "@/app/judge/media/[ballotId]/[side]/route";
import { GET as eye } from "@/app/eye/media/[duelId]/[side]/route";
import { GET as publicMedia } from "@/app/media/entries/[id]/route";

describe("REMOVED entry media", () => {
  it("returns 404 from the public route and every judge and eye route", async () => {
    const routes = [
      watch(new Request("http://localhost/judge/media/watch/entry-removed"), { params: Promise.resolve({ entryId: "entry-removed" }) }),
      stack(new Request("http://localhost/judge/media/stack/entry-removed"), { params: Promise.resolve({ entryId: "entry-removed" }) }),
      side(new Request("http://localhost/judge/media/ballot/drawn"), { params: Promise.resolve({ ballotId: "ballot", side: "drawn" }) }),
      eye(new Request("http://localhost/eye/media/duel/left"), { params: Promise.resolve({ duelId: "duel", side: "left" }) }),
      publicMedia(new Request("http://localhost/media/entries/entry-removed"), { params: Promise.resolve({ id: "entry-removed" }) }),
    ];
    const responses = await Promise.all(routes);
    for (const response of responses) expect(response.status).toBe(404);
  });
});
