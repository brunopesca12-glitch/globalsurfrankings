import { beforeEach, describe, expect, it, vi } from "vitest";

// One mutable fixture: who the wave's surfer is. The routes read it through the mocked database.
const fixture = vi.hoisted(() => ({
  birthDate: new Date("2012-06-15"),
  consents: [] as { id: string }[],
  served: 0,
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, getAll: () => [], set: () => undefined }),
}));
vi.mock("@/lib/auth", () => ({ auth: async () => ({ user: { id: "judge-1" } }) }));
vi.mock("@/lib/judge-media", () => ({
  respondWithVideo: async () => {
    fixture.served += 1;
    return new Response("video", { status: 200 });
  },
}));
vi.mock("@/lib/record-judge-access", () => ({ recordJudgeMinorAccess: async () => undefined }));
vi.mock("@/lib/judge-queue", () => ({ ballotIdForRankedClip: async () => "ballot-1" }));

function athlete() {
  return {
    birthDate: fixture.birthDate,
    user: {
      accountStatus: "ACTIVE",
      signedUpMinor: true,
      publicOptIn: false,
      guardianConsents: fixture.consents,
    },
  };
}

vi.mock("@/lib/db", () => ({
  prisma: {
    entry: {
      findUnique: async ({ where }: { where: { id: string } }) => ({
        id: where.id,
        videoUrl: `https://video.gsr.surf/${where.id}`,
        athlete: athlete(),
      }),
    },
    ballot: {
      findMany: async () => [
        { id: "ballot-1", status: "SEALED", entryId: "wave-1", boardEntryIds: [], lo: 0, hi: 0 },
      ],
      findFirst: async () => ({
        id: "ballot-1",
        status: "SEALED",
        entryId: "wave-1",
        boardEntryIds: [],
        lo: 0,
        hi: 0,
        entry: { videoUrl: "https://video.gsr.surf/wave-1", athlete: athlete() },
      }),
    },
  },
}));

import { GET as watch } from "@/app/judge/media/watch/[entryId]/route";
import { GET as drawn } from "@/app/judge/media/[ballotId]/[side]/route";
import { GET as stack } from "@/app/judge/media/stack/[entryId]/route";

const req = new Request("https://gsr.surf/judge/media/x");
const watchParams = { params: Promise.resolve({ entryId: "wave-1" }) };
const drawnParams = { params: Promise.resolve({ ballotId: "ballot-1", side: "drawn" }) };

describe("judge media for a minor's wave without an active guardian consent", () => {
  beforeEach(() => {
    fixture.birthDate = new Date("2012-06-15");
    fixture.consents = [];
    fixture.served = 0;
  });

  it("answers 404 and serves nothing on /judge/media/watch, /drawn and /stack, SEALED ballot included", async () => {
    for (const response of [await watch(req, watchParams), await drawn(req, drawnParams), await stack(req, watchParams)]) {
      expect(response.status).toBe(404);
    }
    expect(fixture.served).toBe(0);
  });

  it("the same routes serve an adult's wave, so the 404 above is the consent rule", async () => {
    fixture.birthDate = new Date("1990-04-04");
    for (const response of [await watch(req, watchParams), await drawn(req, drawnParams), await stack(req, watchParams)]) {
      expect(response.status).toBe(200);
    }
    expect(fixture.served).toBe(3);
  });
});
