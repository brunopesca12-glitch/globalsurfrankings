import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { leaderboardDivisionLabel } from "@/lib/category";
import { envelopeSpecForEntry, approvedModalitySlug } from "@/lib/envelope-spec";
import { envelopeSponsorsFor, readSubRankingSponsor } from "@/lib/envelope-sponsors";
import { judgeModality, type WaveObservation } from "@/lib/modality";
import { poolTubeCoverAllowed, readingShowsNoTube } from "@/lib/pool-tube-recheck";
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
  it("refuses or holds a pool wave with no tube, and never marks it FIT", () => {
    const decision = judgeModality("pool-tube", poolObs({ tube: "no" }));
    expect(decision.outcome).not.toBe("fit");
    expect(decision.note).not.toMatch(/Pool Frontside Lines/);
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
    expect(submitted.ok === false || submitted.reviewStatus !== "CLEAR" || submitted.modalityCheck !== "FIT").toBe(true);
    if (submitted.ok) {
      expect(submitted.modalityCheck).not.toBe("FIT");
      expect(submitted.reviewStatus).not.toBe("CLEAR");
    }
  });

  it("does not move the wave into Pool Frontside Lines", () => {
    const decision = judgeModality("pool-tube", poolObs({ tube: "no", stance: "frontside" }));
    expect(JSON.stringify(decision)).not.toContain("pool-frontside-lines");
  });

  it("asks the vision reading to treat only a barrel as a tube", () => {
    expect(visionPrompt("look at the stills")).toContain(TUBE_READING);
  });

  it("treats a no-tube reading as not an approved Pool Tube fit", () => {
    expect(readingShowsNoTube("pool-tube", poolObs({ tube: "no" }))).toBe(true);
    expect(poolTubeCoverAllowed({ themeSlug: "pool-tube", reviewStatus: "CLEAR", modalityCheck: "FIT", modalityNote: "This wave fits Pool Ride." })).toBe(true);
    expect(
      poolTubeCoverAllowed({
        themeSlug: "pool-tube",
        reviewStatus: "PENDING_REVIEW",
        modalityCheck: "UNCERTAIN",
        modalityNote: "No tube shows in this clip, so it may not fit this modality.",
      }),
    ).toBe(false);
  });
});

describe("cover uses the modality on the approved record", () => {
  it("builds Pool Tube of the Week only while the check is still an approved fit", () => {
    expect(approvedModalitySlug({ themeSlug: "pool-tube", reviewStatus: "CLEAR", modalityCheck: "FIT" })).toBe("pool-tube");
    const spec = envelopeSpecForEntry({
      themeSlug: "pool-tube",
      isoYear: 2026,
      isoWeek: 50,
      seasonVintage: 2027,
      seasonStartsOn: "2027-01-01",
      reviewStatus: "CLEAR",
      modalityCheck: "FIT",
      modalityNote: "This wave fits Pool Tube.",
    });
    expect(spec.cover.title).toBe("Pool Tube of the Week");
    expect(spec.context).toBe("main");
  });

  it("does not build a Pool Tube cover when the check shows no tube, and does not rename the ranking", () => {
    expect(
      approvedModalitySlug({
        themeSlug: "pool-tube",
        reviewStatus: "PENDING_REVIEW",
        modalityCheck: "UNCERTAIN",
        modalityNote: "No tube shows in this clip, so it may not fit this modality.",
      }),
    ).toBeNull();
    expect(() =>
      envelopeSpecForEntry({
        themeSlug: "pool-tube",
        isoYear: 2026,
        isoWeek: 50,
        seasonVintage: 2026,
        seasonStartsOn: "2026-12-01",
        reviewStatus: "PENDING_REVIEW",
        modalityCheck: "UNCERTAIN",
        modalityNote: "No tube shows in this clip, so it may not fit this modality.",
      }),
    ).toThrow(/no approved modality cover/);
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
