import { describe, expect, it } from "vitest";
import {
  agreementCopy,
  canonicalVote,
  duelAgreements,
  finalLine,
  holdCopy,
  waveJudgeCode,
  merkleRoot,
  mondayGate,
  quorumCount,
  sha256Hex,
  verdictQuorum,
  voteHash,
  waveAgreement,
  isOutlier,
} from "@/lib/receipt";

const vote = {
  voteId: "cmp_1",
  subjectId: "wave_a",
  probeId: "wave_b",
  choice: "BETTER" as const,
  timestamp: "2026-11-26T12:00:00.000Z",
  nonce: "abc123",
};

describe("verdict quorum", () => {
  it("defaults to 3 and reads a later raise from the env", () => {
    expect(verdictQuorum({ ...process.env, GSR_VERDICT_QUORUM: undefined })).toBe(3);
    expect(verdictQuorum({ ...process.env, GSR_VERDICT_QUORUM: "" })).toBe(3);
    expect(verdictQuorum({ ...process.env, GSR_VERDICT_QUORUM: "11" })).toBe(11);
    expect(verdictQuorum({ ...process.env, GSR_VERDICT_QUORUM: "nope" })).toBe(3);
    expect(verdictQuorum({ ...process.env, GSR_VERDICT_QUORUM: "0" })).toBe(3);
  });

  it("counts every distinct judge who placed the wave, calibrated or not", () => {
    const judges = [
      { userId: "a", calibrated: true, qualified: true },
      { userId: "a", calibrated: false, qualified: false },
      { userId: "b", calibrated: true, qualified: false },
      { userId: "c", calibrated: false, qualified: true },
      { userId: "d", calibrated: false, qualified: false },
      { userId: "surfer", own: true, calibrated: true, qualified: true },
      { userId: "voided", voided: true, calibrated: true, qualified: true },
    ];
    expect(quorumCount(judges)).toBe(4);
  });

  it("publishes on 3 distinct uncalibrated judges and holds on 2", () => {
    const judges = Array.from({ length: 3 }, (_, index) => ({
      userId: `j${index}`,
      calibrated: false,
      qualified: false,
    }));
    expect(mondayGate({ judges: judges.slice(0, 2), quorum: 3 })).toBe("quorum");
    expect(mondayGate({ judges, quorum: 3 })).toBe("rank");
    expect(quorumCount(judges)).toBe(3);
    expect(quorumCount(judges.slice(0, 2))).toBe(2);
  });

  it("rolls a short bench to next Monday and ranks once the quorum is in", () => {
    const judges = Array.from({ length: 3 }, (_, index) => ({
      userId: `j${index}`,
      calibrated: true,
      qualified: true,
    }));
    expect(mondayGate({ judges: judges.slice(0, 2), quorum: 3 })).toBe("quorum");
    expect(mondayGate({ judges, quorum: 3 })).toBe("rank");
    expect(holdCopy("QUORUM", 3)).toContain("rolls to next Monday");
    expect(holdCopy("QUORUM", 3)).toContain("not ranked");
    expect(finalLine(0)).toBeNull();
    expect(finalLine(2)).toBeNull();
    expect(finalLine(3)).toBe("Judged by 3 qualified judges.");
    expect(finalLine(6, 7)).toBeNull();
    expect(finalLine(7, 7)).toBe("Judged by 7 qualified judges.");
    expect(agreementCopy(0, 1)).toBe("Agreement —.");
    expect(agreementCopy(0, 1)).not.toContain("100%");
    expect(agreementCopy(3, 1)).toBe("Agreement 100%.");
  });
});

describe("a split still ranks", () => {
  it("does not send a low-agreement wave back for another judgment", () => {
    const judges = Array.from({ length: 3 }, (_, index) => ({
      userId: `j${index}`,
      calibrated: true,
      qualified: true,
    }));
    expect(mondayGate({ judges, quorum: 3 })).toBe("rank");
  });

  it("flags a low-agreement duel and an outlier place", () => {
    const duels = duelAgreements([
      { subjectId: "new", probeId: "old", better: 8, worse: 1 },
      { subjectId: "new", probeId: "other", better: 2, worse: 5 },
    ]);
    expect(duels[0]).toMatchObject({ agree: 8, total: 9, majority: "BETTER" });
    expect(waveAgreement(duels, [1, 1, 1, 2])).toBeCloseTo(5 / 7);
    expect(waveAgreement([], [2, 2, 2, 5])).toBeCloseTo(0.75);
    expect(isOutlier({ place: 5, median: 2 })).toBe(true);
    expect(isOutlier({ place: 3, median: 2 })).toBe(false);
  });
});

describe("commit and merkle root", () => {
  it("hashes a canonical vote and rebuilds the weekly root", () => {
    expect(canonicalVote(vote)).toBe("cmp_1|wave_a|wave_b|BETTER|2026-11-26T12:00:00.000Z|abc123");
    const hash = voteHash(vote);
    expect(hash).toBe(sha256Hex(canonicalVote(vote)));
    expect(hash).toHaveLength(64);

    const other = voteHash({ ...vote, voteId: "cmp_2", choice: "WORSE" });
    const root = merkleRoot([hash, other]);
    expect(root).toBe(merkleRoot([other, hash]));
    const sorted = [hash, other].sort();
    expect(root).toBe(sha256Hex(`${sorted[0]}|${sorted[1]}`));
    expect(merkleRoot([hash])).toBe(hash);
    expect(merkleRoot([])).toBe(sha256Hex(""));

    const three = merkleRoot([hash, other, sha256Hex("c")]);
    expect(three).toHaveLength(64);
    const secret = "test-hmac-secret";
    expect(waveJudgeCode("user_1", "wave_a", secret)).toBe(waveJudgeCode("user_1", "wave_a", secret));
    expect(waveJudgeCode("user_1", "wave_a", secret)).not.toBe(waveJudgeCode("user_1", "wave_b", secret));
    expect(waveJudgeCode("user_1", "wave_a", secret)).not.toBe(waveJudgeCode("user_2", "wave_a", secret));
    expect(waveJudgeCode("user_1", "wave_a", secret)).toMatch(/^J-[0-9A-F]{8}$/);
    expect(() => waveJudgeCode("user_1", "wave_a", "")).toThrow(/GSR_RECEIPT_HMAC_SECRET/);
  });
});
