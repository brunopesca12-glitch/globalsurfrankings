import { describe, expect, it } from "vitest";
import { eyeBadges, streakView, streaksOpenForBand } from "@/lib/eye";
import { falseFinalVerdict, unverifiedBadge } from "@/lib/demo-verdicts";
import { verificationBadge } from "@/lib/format";
import { WHAT_IS_GSR } from "@/lib/home-copy";
import { ORIGINAL_UPLOAD_MAX_BYTES, uploadLimitLabel, uploadTooLargeMessage } from "@/lib/upload-limit";
import { walletFieldEnabled } from "@/lib/wallet";

describe("qa audit guards", () => {
  it("hides streaks for ages 13 to 17 and keeps them for adults", () => {
    expect(streaksOpenForBand("13-15")).toBe(false);
    expect(streaksOpenForBand("16-17")).toBe(false);
    expect(streaksOpenForBand("under-13")).toBe(false);
    expect(streaksOpenForBand(null)).toBe(false);
    expect(streaksOpenForBand("18+")).toBe(true);
    expect(streakView({ band: "16-17", daily: 9, weekly: 4, freezes: 1 })).toEqual({
      open: false,
      daily: 0,
      weekly: 0,
      freezes: 0,
    });
    const badges = eyeBadges({
      duels: 10,
      calibrations: 0,
      calibrationHits: 0,
      dailyStreak: 0,
      freezes: 0,
      eye: 10,
      verdicts: 0,
    });
    expect(badges.some((badge) => badge.id === "week-on" || badge.id === "flat-day")).toBe(false);
  });

  it("keeps the wallet field off unless the flag is on", () => {
    expect(walletFieldEnabled({ ...process.env, GSR_WALLET_FIELD: undefined })).toBe(false);
    expect(walletFieldEnabled({ ...process.env, GSR_WALLET_FIELD: "off" })).toBe(false);
    expect(walletFieldEnabled({ ...process.env, GSR_WALLET_FIELD: "on" })).toBe(true);
  });

  it("caps an original upload at 2 GB", () => {
    expect(ORIGINAL_UPLOAD_MAX_BYTES).toBe(2 * 1024 * 1024 * 1024);
    expect(uploadLimitLabel(ORIGINAL_UPLOAD_MAX_BYTES)).toBe("2 GB");
    expect(uploadTooLargeMessage(ORIGINAL_UPLOAD_MAX_BYTES)).toBe("That video is too large. Keep it under 2 GB.");
  });

  it("shows Verified only after a check is recorded, and Verdict-final rows need judges", () => {
    expect(verificationBadge({ tier: "VERIFIED", verifiedAt: null })).toBeNull();
    expect(verificationBadge({ tier: "VERIFIED_PRO", verifiedAt: new Date("2027-01-02T00:00:00.000Z") })).toBe(
      "Verified Pro",
    );
    expect(falseFinalVerdict({ status: "PLACED", qualifiedJudges: 0 })).toBe(true);
    expect(falseFinalVerdict({ status: "PLACED", qualifiedJudges: 7 })).toBe(false);
    expect(unverifiedBadge(null)).toBe(true);
    expect(unverifiedBadge(new Date("2027-01-02T00:00:00.000Z"))).toBe(false);
  });

  it("keeps the home explanation in one placeholder constant", () => {
    expect(WHAT_IS_GSR.kicker).toBe("PLACEHOLDER");
    expect(WHAT_IS_GSR.body.startsWith("PLACEHOLDER.")).toBe(true);
  });
});
