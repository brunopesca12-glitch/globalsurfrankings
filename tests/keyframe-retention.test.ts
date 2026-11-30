import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { keyframeDeadline, keyframeDue, keyframeIsMinor, resolveKeyframeClock } from "@/lib/keyframe-retention";
import { cronAuthorized } from "@/lib/monday";

const day = 86_400_000;

describe("keyframe retention", () => {
  it("uses 90 days for an adult and 30 for a minor, and stamps old rows only from createdAt", () => {
    const stored = new Date("2026-01-01T12:00:00.000Z");
    expect(keyframeIsMinor({ birthIso: "2000-01-01", signedUpMinor: false, onIso: "2026-01-01" })).toBe(false);
    expect(keyframeIsMinor({ birthIso: "2010-06-01", signedUpMinor: false, onIso: "2026-01-01" })).toBe(true);
    expect(keyframeIsMinor({ birthIso: "2000-01-01", signedUpMinor: true, onIso: "2026-01-01" })).toBe(true);
    expect(keyframeIsMinor({ birthIso: null, signedUpMinor: false, onIso: "2026-01-01" })).toBe(true);
    expect(keyframeIsMinor({ birthIso: "not-a-date", signedUpMinor: false, onIso: "2026-01-01" })).toBe(true);
    expect(keyframeDeadline(stored, false).getTime() - stored.getTime()).toBe(90 * day);
    expect(keyframeDeadline(stored, true).getTime() - stored.getTime()).toBe(30 * day);

    const adult = resolveKeyframeClock({
      id: "old-adult",
      createdAt: stored,
      retainUntil: null,
      entryCreatedAt: new Date("2020-01-01T00:00:00.000Z"),
      birthIso: "1990-01-01",
      signedUpMinor: false,
    });
    expect(adult.stamp).toBe(true);
    expect(adult.retainUntil.toISOString()).toBe(keyframeDeadline(stored, false).toISOString());

    const already = new Date("2026-06-01T00:00:00.000Z");
    const kept = resolveKeyframeClock({
      id: "set",
      createdAt: stored,
      retainUntil: already,
      entryCreatedAt: stored,
      birthIso: "2010-01-01",
      signedUpMinor: true,
    });
    expect(kept).toEqual({ retainUntil: already, stamp: false });

    const now = new Date(stored.getTime() + 91 * day);
    expect(keyframeDue(adult.retainUntil, now)).toBe(true);
    expect(keyframeDue(keyframeDeadline(stored, true), new Date(stored.getTime() + 29 * day))).toBe(false);
  });

  it("purges keyframes from the footage cron and still requires CRON_SECRET", () => {
    const route = readFileSync("app/api/cron/purge-footage/route.ts", "utf8");
    expect(route).toContain("cronAuthorized");
    expect(route).toContain("entryKeyframe.deleteMany");
    expect(route).toContain("retainUntil: null");
    expect(cronAuthorized(null, "secret")).toBe(false);
    expect(cronAuthorized("Bearer secret", "secret")).toBe(true);
    expect(readFileSync("prisma/migrations/20261130160000_keyframe_retention/migration.sql", "utf8")).not.toContain("UPDATE");
  });
});
