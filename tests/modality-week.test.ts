import { describe, expect, it } from "vitest";
import { THEMES } from "@/lib/catalogue";
import { DUPLICATE_MESSAGE, findDuplicate } from "@/lib/duplicates";
import { decideEntry, quotaMessage } from "@/lib/entry-rules";
import { saoPauloDate } from "@/lib/eye";
import { isoWeek, isoWeekKey, weekKey } from "@/lib/iso-week";
import { groupByModalityContest, groupWeeklyLeaderboard } from "@/lib/leaderboard";
import { periodKey } from "@/lib/payment-orders";
import { hashesAfterOriginalPurge } from "@/lib/retention";
import { decideSubmission } from "@/lib/submission-check";
import { sha256Hex } from "@/lib/video-bytes";

const tube = THEMES[0]!;
const pool = THEMES.find((theme) => theme.slug === "wave-pool")!;

const openEntry = {
  dutyCurrent: true,
  environment: "OCEAN" as const,
  theme: tube,
  category: "OPEN" as const,
  existingWeeks: [] as { themeSlug: string; isoYear: number; isoWeek: number }[],
  isoYear: 2027,
  isoWeek: 10,
  today: "2027-03-08",
  videoUrl: "https://video.gsr.surf/demo/wave",
};

describe("one wave per modality per ISO week", () => {
  it("lets one athlete enter all seven modalities in the same week", () => {
    const existing: { themeSlug: string; isoYear: number; isoWeek: number }[] = [];
    for (const theme of THEMES) {
      const decision = decideEntry({
        ...openEntry,
        theme,
        environment: theme.poolOnly ? "POOL" : "OCEAN",
        existingWeeks: existing,
      });
      expect(decision).toEqual({ ok: true, tollCents: 0 });
      existing.push({ themeSlug: theme.slug, isoYear: openEntry.isoYear, isoWeek: openEntry.isoWeek });
    }
    expect(existing).toHaveLength(7);
  });

  it("rejects a second wave in the same modality and week, including Wave Pool", () => {
    const taken = [{ themeSlug: tube.slug, isoYear: 2027, isoWeek: 10 }];
    expect(decideEntry({ ...openEntry, existingWeeks: taken })).toEqual({
      ok: false,
      code: "QUOTA",
      modalityName: tube.name,
    });
    expect(quotaMessage(tube.name)).toBe(`You already entered a wave in ${tube.name} this week.`);
    expect(
      decideEntry({
        ...openEntry,
        theme: pool,
        environment: "POOL",
        existingWeeks: [{ themeSlug: pool.slug, isoYear: 2027, isoWeek: 10 }],
      }),
    ).toEqual({ ok: false, code: "QUOTA", modalityName: "Wave Pool" });
    expect(quotaMessage("Wave Pool")).toBe("You already entered a wave in Wave Pool this week.");
  });

  it("keeps the next ISO week open in a modality that was used last week", () => {
    expect(
      decideEntry({
        ...openEntry,
        isoWeek: 11,
        existingWeeks: [{ themeSlug: tube.slug, isoYear: 2027, isoWeek: 10 }],
      }),
    ).toEqual({ ok: true, tollCents: 0 });
  });
});

describe("the same file cannot enter two modalities", () => {
  const original = new TextEncoder().encode("original-wave-bytes");
  const remux = new TextEncoder().encode("remuxed-public-bytes");
  const contentSha256 = sha256Hex(original);
  const publicSha256 = sha256Hex(remux);
  const known = [
    {
      contentSha256,
      publicSha256,
      frameHashes: [] as string[],
      videoUrl: "https://cdn.example.com/best-tube.mp4",
    },
  ];

  it("rejects the original bytes in a second modality", () => {
    const decision = decideSubmission({
      attested: true,
      themeSlug: "best-aerial",
      videoUrl: null,
      contentSha256,
      publicSha256: null,
      frameHashes: [],
      readable: true,
      known,
      observation: null,
      visionConfigured: false,
    });
    expect(decision.ok).toBe(false);
    if (!decision.ok) expect(decision.error).toBe("This wave is already entered in another modality.");
    expect(decision.ok === false && decision.error).toBe(DUPLICATE_MESSAGE.exact);
  });

  it("rejects a re-upload of the remuxed public file", () => {
    expect(
      findDuplicate({
        contentSha256: publicSha256,
        publicSha256: null,
        frameHashes: [],
        videoUrl: null,
        known,
      })?.kind,
    ).toBe("exact");
  });

  it("keeps both hashes after the private original is purged", () => {
    const stored = hashesAfterOriginalPurge({ contentSha256, publicSha256 });
    const purged = { ...stored, original: null as Uint8Array | null };
    expect(purged.original).toBeNull();
    expect(purged.contentSha256).toBe(sha256Hex(original));
    expect(purged.publicSha256).toBe(sha256Hex(remux));
    expect(
      findDuplicate({
        contentSha256: sha256Hex(original),
        frameHashes: [],
        videoUrl: null,
        known: [{ ...stored, frameHashes: [], videoUrl: known[0]!.videoUrl }],
      })?.kind,
    ).toBe("exact");
    expect(
      findDuplicate({
        contentSha256: sha256Hex(remux),
        frameHashes: [],
        videoUrl: null,
        known: [{ ...stored, frameHashes: [], videoUrl: known[0]!.videoUrl }],
      })?.kind,
    ).toBe("exact");
  });
});

describe("weekly contests stay inside one modality", () => {
  it("gives each modality its own Monday group", () => {
    const waves = THEMES.map((theme, index) => ({
      id: theme.slug,
      modalityKey: theme.slug,
      category: "OPEN",
      sex: "M",
      place: 1,
      isoYear: 2027,
      isoWeek: 10,
      label: `wave-${index}`,
    }));
    const contests = groupByModalityContest(waves);
    expect(contests.size).toBe(7);
    for (const group of contests.values()) {
      expect(group).toHaveLength(1);
      expect(group[0]!.place).toBe(1);
    }
  });

  it("does not merge two modalities into one weekly leaderboard", () => {
    const boards = groupWeeklyLeaderboard([
      { id: "tube", modalityKey: "best-tube", isoYear: 2027, isoWeek: 10, place: 1 },
      { id: "air", modalityKey: "best-aerial", isoYear: 2027, isoWeek: 10, place: 1 },
      { id: "tube-next", modalityKey: "best-tube", isoYear: 2027, isoWeek: 11, place: 2 },
    ]);
    expect(boards.size).toBe(3);
    expect(boards.get("best-tube:2027-W10")?.map((wave) => wave.id)).toEqual(["tube"]);
    expect(boards.get("best-aerial:2027-W10")?.map((wave) => wave.id)).toEqual(["air"]);
  });
});

describe("ISO week identity", () => {
  it("uses one UTC weekKey and does not follow São Paulo local time", () => {
    const instant = new Date("2027-01-04T01:00:00.000Z");
    const week = isoWeek(instant);
    expect(week).toEqual({ isoYear: 2027, isoWeek: 1 });
    expect(weekKey(week.isoYear, week.isoWeek)).toBe("2027-W01");
    expect(isoWeekKey(instant)).toBe(weekKey(week.isoYear, week.isoWeek));
    expect(periodKey(week.isoYear, week.isoWeek)).toBe(weekKey(week.isoYear, week.isoWeek));
    expect(saoPauloDate(instant)).toBe("2027-01-03");
  });
});
