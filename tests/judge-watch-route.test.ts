import { beforeEach, describe, expect, it, vi } from "vitest";

const jar = vi.hoisted(() => {
  const map = new Map<string, string>();
  return {
    map,
    reset() {
      map.clear();
    },
  };
});

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = jar.map.get(name);
      return value ? { value } : undefined;
    },
    getAll: () => [...jar.map.entries()].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => {
      if (!value) jar.map.delete(name);
      else jar.map.set(name, value);
    },
  }),
}));

vi.mock("@/lib/auth", () => ({
  auth: async () => ({ user: { id: "judge-1" } }),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    entry: {
      findUnique: async ({ where }: { where: { id: string } }) => ({
        id: where.id,
        videoUrl: `https://video.gsr.surf/${where.id}`,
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
      findFirst: async () => null,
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
import { comparisonWatchAllows, WATCH_COOKIE_PREFIX, WATCH_FLOOR_MS } from "@/lib/judge-watch";

const secret = "route-watch-secret";

describe("feed watch route", () => {
  beforeEach(() => {
    jar.reset();
    process.env.AUTH_SECRET = secret;
  });

  it("keeps both clips when the two videos are requested together", async () => {
    const [drawn, probe] = await Promise.all([
      GET(new Request("https://gsr.surf/judge/media/watch/drawn"), { params: Promise.resolve({ entryId: "drawn" }) }),
      GET(new Request("https://gsr.surf/judge/media/watch/probe"), { params: Promise.resolve({ entryId: "probe" }) }),
    ]);
    expect(drawn.status).toBe(200);
    expect(probe.status).toBe(200);
    const cookies = [...jar.map.entries()].map(([name, value]) => ({ name, value }));
    expect(cookies).toHaveLength(2);
    expect(cookies.every((cookie) => cookie.name.startsWith(WATCH_COOKIE_PREFIX))).toBe(true);
    expect(JSON.stringify(cookies)).not.toContain("drawn");
    expect(JSON.stringify(cookies)).not.toContain("probe");
    const servedAt = Date.now();
    expect(comparisonWatchAllows("drawn", "probe", "ballot-1", "judge-1", cookies, secret, servedAt)).toBe(false);
    expect(comparisonWatchAllows("drawn", "probe", "ballot-1", "judge-1", cookies, secret, servedAt + WATCH_FLOOR_MS)).toBe(
      true,
    );
  });

  it("refuses the vote when the feed videos were not served", () => {
    expect(comparisonWatchAllows("drawn", "probe", "ballot-1", "judge-1", [], secret)).toBe(false);
  });
});
