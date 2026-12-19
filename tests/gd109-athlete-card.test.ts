import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AthleteCard } from "@/components/athlete/AthleteCard";
import { AthleteProfileView } from "@/components/athlete/AthleteProfileView";
import type { AthleteCardData } from "@/lib/athlete-card";
import { athleteCardSubrankings } from "@/lib/athlete-card-subrankings";
import type { RankingRow } from "@/lib/data";

const bag = {
  athlete: null as Record<string, unknown> | null,
  peers: [] as { id: string; country: string }[],
  editions: new Map<string, Map<string, RankingRow>>(),
};

vi.mock("@/lib/db", () => ({
  prisma: {
    athlete: {
      findUnique: async () => bag.athlete,
      findMany: async () => bag.peers,
    },
  },
}));

vi.mock("@/lib/data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/data")>();
  return {
    ...actual,
    getSeasonRankings: async () => bag.editions,
  };
});

function rankingRow(partial: Partial<RankingRow> & Pick<RankingRow, "athleteId" | "displayName" | "slug" | "points">): RankingRow {
  return {
    verification: "VERIFIED",
    verifiedAt: null,
    city: null,
    hashtags: [],
    results: 1,
    publicProfile: true,
    clipEntryId: null,
    ...partial,
  };
}

function card(partial: Partial<AthleteCardData> = {}): AthleteCardData {
  return {
    handle: "thiago-lemos",
    name: "Thiago Lemos",
    subtitle: "Brazil · Open men",
    week: 3,
    weekLabel: "SEASON ONE · W3",
    rows: [
      { number: "#1", title: "The Crown · World", subtitle: "annual ranking", lime: true },
      { number: "2nd", title: "Tube", subtitle: "W2", lime: false },
    ],
    subrankings: [],
    rookie: false,
    footerLeft: "gsr.surf/thiago-lemos",
    footerRight: "Results from the public log",
    locale: "en",
    ...partial,
  };
}

function html(data: AthleteCardData, format: "post" | "story" | "og") {
  return renderToStaticMarkup(createElement(AthleteCard, { data, format }));
}

function athleteRecord(hashtags: string[]) {
  return {
    id: "ath-thiago",
    slug: "thiago-lemos",
    displayName: "Thiago Lemos",
    birthDate: new Date("1996-04-04T00:00:00.000Z"),
    sex: "M",
    country: "BR",
    hashtags,
    user: { accountStatus: "ACTIVE", signedUpMinor: false, publicOptIn: true },
    entries: [
      {
        status: "PLACED",
        isoYear: 2026,
        isoWeek: 50,
        weeklyPlace: 2,
        category: "OPEN",
        sex: "M",
        theme: { slug: "best-tube" },
        placement: { place: 2 },
      },
    ],
  };
}

describe("GD-109 athlete card subrankings", () => {
  it("omits unranked tags and never returns rank 0", () => {
    const world = [
      rankingRow({ athleteId: "a", displayName: "A", slug: "a", points: 40, hashtags: ["saopaulosurfclub"] }),
      rankingRow({ athleteId: "b", displayName: "B", slug: "b", points: 20, hashtags: ["arpoadorsurfclub"] }),
    ];
    expect(athleteCardSubrankings({ athleteId: "a", tags: [], world })).toEqual([]);
    expect(athleteCardSubrankings({ athleteId: "missing", tags: ["saopaulosurfclub"], world })).toEqual([]);
    const one = athleteCardSubrankings({ athleteId: "b", tags: ["arpoadorsurfclub"], world });
    expect(one).toEqual([{ rank: 1, title: "arpoadorsurfclub", slug: "arpoadorsurfclub" }]);
    expect(one.some((row) => row.rank === 0)).toBe(false);
  });

  it("ranks the athlete inside each active sub-ranking", () => {
    const world = [
      rankingRow({
        athleteId: "other",
        displayName: "Other",
        slug: "other",
        points: 50,
        hashtags: ["saopaulosurfclub", "arpoadorsurfclub"],
      }),
      rankingRow({
        athleteId: "ath-thiago",
        displayName: "Thiago Lemos",
        slug: "thiago-lemos",
        points: 30,
        hashtags: ["saopaulosurfclub", "arpoadorsurfclub"],
      }),
    ];
    const rows = athleteCardSubrankings({
      athleteId: "ath-thiago",
      tags: ["saopaulosurfclub", "arpoadorsurfclub"],
      world,
    });
    expect(rows).toEqual([
      { rank: 2, title: "saopaulosurfclub", slug: "saopaulosurfclub" },
      { rank: 2, title: "arpoadorsurfclub", slug: "arpoadorsurfclub" },
    ]);
  });
});

describe("GD-109 getAthleteCard subrankings", () => {
  beforeEach(() => {
    bag.athlete = athleteRecord([]);
    bag.peers = [{ id: "ath-thiago", country: "BR" }];
    bag.editions = new Map([
      [
        "best-tube:OPEN:M",
        new Map([
          [
            "ath-thiago",
            rankingRow({
              athleteId: "ath-thiago",
              displayName: "Thiago Lemos",
              slug: "thiago-lemos",
              points: 30,
              hashtags: [],
            }),
          ],
        ]),
      ],
    ]);
  });

  it("returns no subrankings when the athlete has none", async () => {
    const { getAthleteCard } = await import("@/lib/athlete-card");
    const data = await getAthleteCard("thiago-lemos");
    expect(data?.subrankings).toEqual([]);
    expect(data?.rows.some((row) => row.number === "0" || row.number === "–")).toBe(false);
    expect(data?.rows.some((row) => row.subtitle === "annual ranking" && row.number.startsWith("#"))).toBe(true);
  });

  it("returns one ranked sub-ranking with rank, title, and slug", async () => {
    bag.athlete = athleteRecord(["arpoadorsurfclub"]);
    bag.editions = new Map([
      [
        "best-tube:OPEN:M",
        new Map([
          [
            "ath-thiago",
            rankingRow({
              athleteId: "ath-thiago",
              displayName: "Thiago Lemos",
              slug: "thiago-lemos",
              points: 30,
              hashtags: ["arpoadorsurfclub"],
            }),
          ],
        ]),
      ],
    ]);
    const { getAthleteCard } = await import("@/lib/athlete-card");
    const data = await getAthleteCard("thiago-lemos");
    expect(data?.subrankings).toEqual([{ rank: 1, title: "arpoadorsurfclub", slug: "arpoadorsurfclub" }]);
  });

  it("returns two or more ranked sub-rankings", async () => {
    bag.athlete = athleteRecord(["saopaulosurfclub", "arpoadorsurfclub"]);
    bag.peers = [
      { id: "ath-thiago", country: "BR" },
      { id: "ath-mateo", country: "AR" },
    ];
    bag.editions = new Map([
      [
        "best-tube:OPEN:M",
        new Map([
          [
            "ath-thiago",
            rankingRow({
              athleteId: "ath-thiago",
              displayName: "Thiago Lemos",
              slug: "thiago-lemos",
              points: 50,
              hashtags: ["saopaulosurfclub", "arpoadorsurfclub"],
            }),
          ],
          [
            "ath-mateo",
            rankingRow({
              athleteId: "ath-mateo",
              displayName: "Mateo Cruz",
              slug: "mateo-cruz",
              points: 30,
              hashtags: ["arpoadorsurfclub"],
            }),
          ],
        ]),
      ],
    ]);
    const { getAthleteCard } = await import("@/lib/athlete-card");
    const data = await getAthleteCard("thiago-lemos");
    expect(data?.subrankings).toEqual([
      { rank: 1, title: "saopaulosurfclub", slug: "saopaulosurfclub" },
      { rank: 1, title: "arpoadorsurfclub", slug: "arpoadorsurfclub" },
    ]);
  });

  it("ranks mateo-cruz second in arpoadorsurfclub", async () => {
    bag.athlete = {
      ...athleteRecord(["arpoadorsurfclub"]),
      id: "ath-mateo",
      slug: "mateo-cruz",
      displayName: "Mateo Cruz",
      country: "AR",
    };
    bag.peers = [
      { id: "ath-thiago", country: "BR" },
      { id: "ath-mateo", country: "AR" },
    ];
    bag.editions = new Map([
      [
        "best-tube:OPEN:M",
        new Map([
          [
            "ath-thiago",
            rankingRow({
              athleteId: "ath-thiago",
              displayName: "Thiago Lemos",
              slug: "thiago-lemos",
              points: 50,
              hashtags: ["saopaulosurfclub", "arpoadorsurfclub"],
            }),
          ],
          [
            "ath-mateo",
            rankingRow({
              athleteId: "ath-mateo",
              displayName: "Mateo Cruz",
              slug: "mateo-cruz",
              points: 30,
              hashtags: ["arpoadorsurfclub"],
            }),
          ],
        ]),
      ],
    ]);
    const { getAthleteCard } = await import("@/lib/athlete-card");
    const data = await getAthleteCard("mateo-cruz");
    expect(data?.subrankings).toEqual([{ rank: 2, title: "arpoadorsurfclub", slug: "arpoadorsurfclub" }]);
  });
});

describe("GD-109 AthleteCard rendering", () => {
  const none = card({ subrankings: [] });
  const one = card({
    handle: "mateo-cruz",
    name: "Mateo Cruz",
    footerLeft: "gsr.surf/mateo-cruz",
    subrankings: [{ rank: 2, title: "arpoadorsurfclub", slug: "arpoadorsurfclub" }],
  });
  const two = card({
    subrankings: [
      { rank: 1, title: "saopaulosurfclub", slug: "saopaulosurfclub" },
      { rank: 1, title: "arpoadorsurfclub", slug: "arpoadorsurfclub" },
    ],
  });

  it("omits the subrankings block when there are none, for post, story, and og", () => {
    for (const format of ["post", "story", "og"] as const) {
      const markup = html(none, format);
      expect(markup).not.toContain("athlete-card-subrankings");
      expect(markup).not.toContain("Sub-rankings");
      expect(markup).not.toMatch(/>0</);
      expect(markup).not.toContain("–");
    }
  });

  it("shows rank and name for one sub-ranking on post, story, and og", () => {
    for (const format of ["post", "story", "og"] as const) {
      const markup = html(one, format);
      expect(markup).toContain("athlete-card-subrankings");
      expect(markup).toContain("#2");
      expect(markup).toContain("arpoadorsurfclub");
      expect(markup).not.toMatch(/>0</);
      expect(markup).not.toContain("–");
    }
  });

  it("shows rank and name for two sub-rankings on post, story, and og", () => {
    for (const format of ["post", "story", "og"] as const) {
      const markup = html(two, format);
      expect(markup).toContain("#1");
      expect(markup).toContain("saopaulosurfclub");
      expect(markup).toContain("arpoadorsurfclub");
      expect(markup).not.toContain("–");
    }
  });
});

describe("GD-109 Instagram export buttons", () => {
  it("labels Instagram Post, Instagram Story, and Copy link in EN and PT", () => {
    const en = renderToStaticMarkup(createElement(AthleteProfileView, { data: card(), locale: "en" }));
    const pt = renderToStaticMarkup(createElement(AthleteProfileView, { data: card({ locale: "pt" }), locale: "pt" }));
    expect(en).toContain("Instagram Post");
    expect(en).toContain("Instagram Story");
    expect(en).toContain("Copy link");
    expect(pt).toContain("Instagram Post");
    expect(pt).toContain("Instagram Story");
    expect(pt).toContain("Copiar link");
    expect(en).not.toContain("Download post");
    expect(pt).not.toContain("Baixar story");
  });
});
