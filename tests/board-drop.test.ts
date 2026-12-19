import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BOARD_DROP_CRON,
  BOARD_DROP_HOUR,
  cronAuthorized,
  isBoardDropOpen,
  isSaoPauloMonday,
  mondayCountdown,
} from "@/lib/board-drop";

describe("Monday board drop", () => {
  it("schedules Monday 12:00 UTC", () => {
    const vercel = JSON.parse(readFileSync("vercel.json", "utf8")) as {
      crons: { path: string; schedule: string }[];
      regions: string[];
    };
    const drop = vercel.crons.find((cron) => cron.path === "/api/cron/monday-verdict");
    expect(drop?.schedule).toBe(BOARD_DROP_CRON);
    expect(BOARD_DROP_CRON).toBe("0 12 * * 1");
    expect(BOARD_DROP_HOUR).toBe(12);
    expect(vercel.regions).toEqual(["gru1"]);
  });

  it("opens at Monday 12:00 UTC and stays shut earlier that morning", () => {
    const beforeNoon = new Date("2026-10-19T11:59:59.000Z");
    const atNoon = new Date("2026-10-19T12:00:00.000Z");
    const tuesday = new Date("2026-10-20T12:00:00.000Z");
    expect(isSaoPauloMonday(beforeNoon)).toBe(true);
    expect(isBoardDropOpen(beforeNoon)).toBe(false);
    expect(isBoardDropOpen(atNoon)).toBe(true);
    expect(isSaoPauloMonday(tuesday)).toBe(false);
    expect(isBoardDropOpen(tuesday)).toBe(false);
    expect(mondayCountdown(beforeNoon)).toBe("Monday's verdict publishes today at 12:00 UTC.");
    expect(mondayCountdown(atNoon)).toBe("Monday's verdict published today at 12:00 UTC.");
    expect(mondayCountdown(new Date("2026-10-18T12:00:00.000Z"))).toBe(
      "Monday's verdict publishes tomorrow at 12:00 UTC.",
    );
  });

  it("accepts only the bearer secret", () => {
    expect(cronAuthorized(null, undefined)).toBe(false);
    expect(cronAuthorized("Bearer secret", "secret")).toBe(true);
    expect(cronAuthorized("Bearer other", "secret")).toBe(false);
    expect(cronAuthorized("Bearer secret-extra", "secret")).toBe(false);
    expect(() => cronAuthorized("nope", "secret")).not.toThrow();
  });
});
