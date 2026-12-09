import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { eyeBadges, streakView, streaksOpenForBand } from "@/lib/eye";
import { falseFinalVerdict, unverifiedBadge } from "@/lib/demo-verdicts";
import { publishedWavePoints, shownPlace, verificationBadge } from "@/lib/format";
import { WHAT_IS_GSR } from "@/lib/home-copy";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB, uploadLimitLabel, uploadTooLargeMessage } from "@/lib/upload-limit";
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

  it("caps an original upload at 512 MB", () => {
    expect(MAX_UPLOAD_MB).toBe(512);
    expect(MAX_UPLOAD_BYTES).toBe(512 * 1024 * 1024);
    expect(uploadLimitLabel(MAX_UPLOAD_BYTES)).toBe("512 MB");
    expect(uploadTooLargeMessage(MAX_UPLOAD_BYTES)).toBe("That video is too large. Keep it under 512 MB.");
    expect(uploadTooLargeMessage(MAX_UPLOAD_BYTES, "pt")).toBe("Esse vídeo é grande demais. Mantenha abaixo de 512 MB.");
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

  it("hides a place when the wave has no points", () => {
    expect(shownPlace({ place: 1, points: 0 })).toBe("Awaiting verdict");
    expect(
      publishedWavePoints({
        createdAt: new Date("2026-06-01T00:00:00.000Z"),
        status: "PLACED",
        holdReason: "NONE",
        placement: { place: 1 },
      }),
    ).toBe(0);
    expect(
      shownPlace({
        place: 1,
        points: publishedWavePoints({
          createdAt: new Date("2026-06-01T00:00:00.000Z"),
          status: "PLACED",
          holdReason: "NONE",
          placement: { place: 1 },
        }),
      }),
    ).not.toBe("1st");
    expect(shownPlace({ place: null, points: 12 })).toBe("Awaiting verdict");
    expect(shownPlace({ place: 1, points: 28.28 })).toBe("1st");
  });

  it("states the approved home definition", () => {
    expect(WHAT_IS_GSR.title).toBe("GSR is the weekly global surf ranking by video submission.");
    expect(WHAT_IS_GSR.body).toBe("GSR is the weekly global surf ranking by video submission.");
    expect(WHAT_IS_GSR.body).not.toMatch(/\bprize\b/i);
  });

  it("does not use the word prize on public pages", () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
    const pages = [
      ...pageFiles(path.join(root, "app")),
      path.join(root, "app/layout.tsx"),
      path.join(root, "components/Header.tsx"),
      path.join(root, "components/Footer.tsx"),
      path.join(root, "components/Forms.tsx"),
      path.join(root, "components/LegalSlotPage.tsx"),
      path.join(root, "lib/home-copy.ts"),
    ];
    const identityWhenPaid =
      "No identity check to enter. If a prize is paid, identity is verified only then, under Art. 31.";
    const hits = pages.flatMap((file) => {
      const text = readFileSync(file, "utf8").replace(/^import .*$/gm, "").replaceAll(identityWhenPaid, "");
      return /\bprize\b/i.test(text) ? [path.relative(root, file)] : [];
    });
    expect(hits).toEqual([]);
  });
});

function pageFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "admin" || entry.name === "api") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...pageFiles(full));
    else if (entry.name === "page.tsx") found.push(full);
  }
  return found;
}
