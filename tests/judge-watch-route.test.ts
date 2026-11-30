import { beforeEach, describe, expect, it, vi } from "vitest";

const jar = vi.hoisted(() => ({ value: undefined as string | undefined }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (jar.value ? { value: jar.value } : undefined),
    set: (_name: string, value: string) => {
      jar.value = value;
    },
  }),
}));

vi.mock("@/lib/auth", () => ({
  auth: async () => ({ user: { id: "judge-1" } }),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    entry: {
      findUnique: async () => ({
        id: "drawn",
        videoUrl: "https://video.gsr.surf/drawn",
        athlete: {
          birthDate: new Date("1990-01-01"),
          user: { accountStatus: "ACTIVE", signedUpMinor: false, publicOptIn: true },
        },
      }),
    },
    ballot: {
      findMany: async () => [
        {
          id: "ballot-1",
          status: "OPEN",
          entryId: "drawn",
          boardEntryIds: ["older", "probe"],
          lo: 0,
          hi: 2,
        },
      ],
    },
  },
}));

vi.mock("@/lib/judge-media", () => ({
  respondWithVideo: async () => new Response("video", { status: 200 }),
}));

vi.mock("@/lib/record-judge-access", () => ({
  recordJudgeMinorAccess: async () => undefined,
}));

import { GET } from "@/app/judge/media/watch/[entryId]/route";
import { comparisonWatchAllows, watchedClips, WATCH_COOKIE, WATCH_FLOOR_MS } from "@/lib/judge-watch";

const secret = "route-watch-secret";

describe("feed watch route", () => {
  beforeEach(() => {
    jar.value = undefined;
    process.env.AUTH_SECRET = secret;
  });

  it("records the ballot on GET and that cookie lets the second vote through", async () => {
    const drawn = await GET(new Request("https://gsr.surf/judge/media/watch/drawn"), {
      params: Promise.resolve({ entryId: "drawn" }),
    });
    expect(drawn.status).toBe(200);
    const afterDrawn = jar.value;
    expect(afterDrawn).toBeTruthy();
    expect(afterDrawn).not.toContain("judge-1");
    expect(afterDrawn).not.toContain("drawn");

    const probe = await GET(new Request("https://gsr.surf/judge/media/watch/probe"), {
      params: Promise.resolve({ entryId: "probe" }),
    });
    expect(probe.status).toBe(200);
    expect(jar.value).not.toContain("probe");

    const watched = watchedClips(jar.value, "judge-1", "ballot-1", secret, Date.now() + 60_000);
    const servedAt = Math.max(...watched.map((clip) => clip.at));
    expect(comparisonWatchAllows(1, "drawn", "probe", watched, secret, servedAt)).toBe(false);
    expect(comparisonWatchAllows(1, "drawn", "probe", watched, secret, servedAt + WATCH_FLOOR_MS - 1)).toBe(false);
    expect(comparisonWatchAllows(1, "drawn", "probe", watched, secret, servedAt + WATCH_FLOOR_MS)).toBe(true);
    expect(watchedClips(jar.value, "other-judge", "ballot-1", secret, Date.now() + 60_000)).toEqual([]);
    expect(watchedClips(jar.value, "judge-1", "other-ballot", secret, Date.now() + 60_000)).toEqual([]);
    expect(WATCH_COOKIE).toBe("gsr-watch");
  });

  it("refuses the second vote when the feed videos were not served", () => {
    expect(comparisonWatchAllows(1, "drawn", "probe", [], secret)).toBe(false);
  });
});
