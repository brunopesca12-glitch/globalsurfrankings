import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { leaderboardDivisionLabel } from "@/lib/category";
import { envelopeSpecForEntry, approvedModalitySlug } from "@/lib/envelope-spec";
import { envelopeSponsorsFor, readSubRankingSponsor } from "@/lib/envelope-sponsors";
import { judgeModality, type WaveObservation } from "@/lib/modality";
import { coverDecisionIsClear, coverMarkFor, coverSlugFromReading, storedCoverFromPath } from "@/lib/pool-tube-recheck";
import { envelopeCoverIsCurrent } from "@/lib/envelope";
import { seasonWeekNumber, weekSeasonLine } from "@/lib/nomenclature";
import { decideSubmission } from "@/lib/submission-check";
import { visionPrompt, TUBE_READING } from "@/lib/vision";
import { SUB_CARD_S, subRankingCardFor } from "@/lib/envelope-render";
import { DesktopLeaderboard } from "@/components/desktop/DesktopLeaderboard";
import type { RankingRow } from "@/lib/data";

vi.mock("@/app/actions/subranking-picks", () => ({
  createSubRanking: async () => ({ ok: false, error: "signIn" }),
  joinCrew: async () => ({ ok: false, error: "signIn" }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: unknown }) => createElement("a", { href, ...props }, children as never),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ refresh: () => undefined }),
}));

function poolObs(partial: Partial<WaveObservation>): WaveObservation {
  return {
    setting: "pool",
    stance: "frontside",
    tube: "no",
    aerial: "no",
    size: "medium",
    paddleIn: "yes",
    confidence: 0.95,
    stillRiding: "no",
    startsMidRide: "no",
    ...partial,
  };
}

describe("Pool Tube check does not approve a wave with no tube", () => {
  it("refuses a pool wave with no tube, and never marks it FIT", () => {
    const decision = judgeModality("pool-tube", poolObs({ tube: "no" }));
    expect(decision.outcome).toBe("refused");
    const submitted = decideSubmission({
      attested: true,
      themeSlug: "pool-tube",
      videoUrl: null,
      contentSha256: "pool-tube-no-tube",
      frameHashes: ["0123456789abcdef"],
      readable: true,
      known: [],
      observation: poolObs({ tube: "no" }),
      visionConfigured: true,
    });
    expect(submitted.ok).toBe(false);
    if (!submitted.ok) {
      expect(submitted.error).toMatch(/No tube shows/);
      expect(submitted.goTo).toBe("pool-frontside-lines");
    }
  });

  it("offers Pool Frontside Lines after a refused no-tube frontside wave, without rewriting the stored title", () => {
    const decision = judgeModality("pool-tube", poolObs({ tube: "no", stance: "frontside" }));
    expect(decision).toMatchObject({ outcome: "refused", goTo: "pool-frontside-lines" });
  });

  it("asks the vision reading to treat only a barrel as a tube", () => {
    expect(visionPrompt("look at the stills")).toContain(TUBE_READING);
  });

  it("keeps the cover on the stored modality, even after a clear no-tube reading", () => {
    expect(coverSlugFromReading("pool-tube", { tube: "no", stance: "frontside" })).toBe("pool-tube");
    expect(coverSlugFromReading("pool-tube", { tube: "unknown", stance: "frontside" })).toBe("pool-tube");
    expect(coverSlugFromReading("pool-tube", { tube: "yes", stance: "frontside" })).toBe("pool-tube");
    expect(coverSlugFromReading("pool-tube", null)).toBe("pool-tube");
    expect(storedCoverFromPath("enveloped/wave-read15-cv-pool-frontside-lines-abc.mp4")).toBe("pool-frontside-lines");
    expect(storedCoverFromPath("enveloped/wave-read15-cv-keep-abc.mp4")).toBeNull();
    expect(coverDecisionIsClear(null)).toBe(false);
    expect(coverDecisionIsClear({ tube: "unknown", stance: "frontside" })).toBe(false);
    expect(coverDecisionIsClear({ tube: "no", stance: "unknown" })).toBe(false);
    expect(coverMarkFor("pool-tube", null)).toBe("-cv-pool-tube");
    expect(coverMarkFor("pool-tube", { tube: "unknown", stance: "unknown" })).toBe("-cv-pool-tube");
    expect(envelopeCoverIsCurrent("enveloped/wave-read15-cv-keep-abc.mp4", "pool-tube")).toBe(false);
    expect(envelopeCoverIsCurrent("enveloped/wave-read15-cv-pool-frontside-lines-abc.mp4", "pool-tube")).toBe(true);
    expect(envelopeCoverIsCurrent("enveloped/wave-read15-cv-pool-tube-abc.mp4", "pool-tube")).toBe(true);
  });

  it("shows season week 2 for a 2026-W50 wave in the season that starts 1 December 2026", () => {
    expect(seasonWeekNumber(2026, 50, "2026-12-01")).toBe(2);
    expect(weekSeasonLine(2, 2026)).toBe("WEEK 2 · SEASON 2026");
  });
});

describe("cover uses the modality on the approved record", () => {
  it("keeps Pool Tube of the Week when the reading is missing or unclear", () => {
    expect(approvedModalitySlug({ themeSlug: "pool-tube" })).toBe("pool-tube");
    const spec = envelopeSpecForEntry({
      themeSlug: "pool-tube",
      isoYear: 2026,
      isoWeek: 50,
      seasonVintage: 2027,
      seasonStartsOn: "2027-01-01",
      reviewStatus: "CLEAR",
      modalityCheck: "FIT",
      modalityNote: "This wave fits Pool Ride.",
    });
    expect(spec.cover.title).toBe("Pool Tube of the Week");
    expect(spec.context).toBe("main");
  });

  it("keeps Pool Tube of the Week on the cover when the wave is stored as Pool Tube", () => {
    expect(approvedModalitySlug({ themeSlug: "pool-tube", coverReading: { tube: "no", stance: "frontside" } })).toBe("pool-tube");
    const spec = envelopeSpecForEntry({
      themeSlug: "pool-tube",
      isoYear: 2026,
      isoWeek: 50,
      seasonVintage: 2026,
      seasonStartsOn: "2026-12-01",
      reviewStatus: "CLEAR",
      modalityCheck: "FIT",
      coverReading: { tube: "no", stance: "frontside" },
    });
    expect(spec.cover.title).toBe("Pool Tube of the Week");
  });
});

describe("sub-ranking card stays off the stored main envelope", () => {
  it("adds the 1.5 s card only in the sub-ranking context with a sponsor", () => {
    expect(SUB_CARD_S).toBe(1.5);
    expect(subRankingCardFor({ context: "main", sponsors: { subRanking: { name: "Club", sponsor: "Brand" } } })).toBeNull();
    expect(
      subRankingCardFor({
        context: "sub-ranking",
        sponsors: { subRanking: { name: "Club", sponsor: "Brand" } },
      }),
    ).toEqual({ name: "Club", sponsor: "Brand" });
    expect(readSubRankingSponsor("saopaulosurfclub", {} as NodeJS.ProcessEnv)).toBeNull();
    expect(envelopeSponsorsFor({ themeSlug: "pool-tube", context: "main" }).subRanking ?? null).toBeNull();
  });
});

describe("leaderboard division menu names", () => {
  it("shows Grandmasters 50+ and Kahuna 60+, and leaves the other labels", () => {
    expect(leaderboardDivisionLabel("OPEN")).toBe("Open");
    expect(leaderboardDivisionLabel("MASTERS_40")).toBe("Masters 40+");
    expect(leaderboardDivisionLabel("MASTERS_50")).toBe("Grandmasters 50+");
    expect(leaderboardDivisionLabel("MASTERS_60")).toBe("Kahuna 60+");
    expect(leaderboardDivisionLabel("U18")).toBe("Sub-18");
    expect(leaderboardDivisionLabel("U15")).toBe("Sub-15");
  });

  it("renders those names in the leaderboard division menu", () => {
    const html = renderToStaticMarkup(
      createElement(DesktopLeaderboard, {
        locale: "en",
        editions: new Map([["tube:OPEN:M", new Map<string, RankingRow>()]]),
        weekPoints: [],
        tags: [],
        signedIn: false,
        presenter: null,
        now: new Date("2027-01-02T18:00:00.000Z"),
      }),
    );
    expect(html).toContain(">Grandmasters 50+<");
    expect(html).toContain(">Kahuna 60+<");
    expect(html).toContain(">Masters 40+<");
    expect(html).toContain(">Open<");
    expect(html).not.toContain(">50+<");
    expect(html).not.toContain(">60+<");
  });
});
