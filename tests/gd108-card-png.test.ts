import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/athlete-card", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/athlete-card")>();
  return {
    ...actual,
    getAthleteCard: async (handle: string) => {
      if (handle !== "caio-mendes") return null;
      return {
        handle: "caio-mendes",
        name: "Caio Mendes",
        subtitle: "Brazil · Open men",
        week: 3,
        weekLabel: "SEASON ONE · W3",
        rows: [
          { number: "#2", title: "Global Surfer of the Year · World", subtitle: "annual ranking", lime: true },
          { number: "1st", title: "Tube", subtitle: "W2", lime: false },
        ],
        subrankings: [],
        rookie: false,
        footerLeft: "gsr.surf/caio-mendes",
        footerRight: "Results from the public log",
        locale: "en" as const,
      };
    },
  };
});

vi.mock("next/cache", () => ({
  unstable_cache: (fn: () => unknown) => fn,
  revalidateTag: () => undefined,
  revalidatePath: () => undefined,
}));

function pngSize(bytes: Uint8Array): { width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

describe("GD-108 card.png", () => {
  it("returns a PNG for post, story, and og, with the download filename", async () => {
    const { GET } = await import("@/app/athlete/[slug]/card.png/route");
    for (const [format, width, height] of [
      ["post", 1080, 1350],
      ["story", 1080, 1920],
      ["og", 1200, 630],
    ] as const) {
      const response = await GET(new Request(`http://localhost/athlete/caio-mendes/card.png?format=${format}&download=1`), {
        params: Promise.resolve({ slug: "caio-mendes" }),
      });
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toMatch(/image\/png/);
      expect(response.headers.get("content-disposition")).toBe('attachment; filename="gsr-caio-mendes-w3.png"');
      const bytes = new Uint8Array(await response.arrayBuffer());
      expect(bytes.byteLength).toBeGreaterThan(100);
      expect(pngSize(bytes)).toEqual({ width, height });
    }
  }, 20_000);

  it("returns 404 for a reserved handle", async () => {
    const { GET } = await import("@/app/athlete/[slug]/card.png/route");
    const response = await GET(new Request("http://localhost/athlete/leaderboard/card.png?format=post"), {
      params: Promise.resolve({ slug: "leaderboard" }),
    });
    expect(response.status).toBe(404);
  });
});
