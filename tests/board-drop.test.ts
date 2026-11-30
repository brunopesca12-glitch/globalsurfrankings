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
  it("schedules noon Brasília, which is 15:00 UTC, with no daylight saving", () => {
    const vercel = JSON.parse(readFileSync("vercel.json", "utf8")) as {
      crons: { path: string; schedule: string }[];
    };
    const drop = vercel.crons.find((cron) => cron.path === "/api/cron/monday-verdict");
    expect(drop?.schedule).toBe(BOARD_DROP_CRON);
    expect(BOARD_DROP_CRON).toBe("0 15 * * 1");
    expect(BOARD_DROP_HOUR).toBe(12);
  });

  it("opens at noon Brasília and stays shut at the old 09:00 Brasília / 12:00 UTC slot", () => {
    const beforeNoon = new Date("2026-10-19T12:00:00.000Z");
    const atNoon = new Date("2026-10-19T15:00:00.000Z");
    const tuesday = new Date("2026-10-20T15:00:00.000Z");
    expect(isSaoPauloMonday(beforeNoon)).toBe(true);
    expect(isBoardDropOpen(beforeNoon)).toBe(false);
    expect(isBoardDropOpen(atNoon)).toBe(true);
    expect(isSaoPauloMonday(tuesday)).toBe(false);
    expect(isBoardDropOpen(tuesday)).toBe(false);
    expect(mondayCountdown(beforeNoon)).toBe("Monday's verdict publishes today at 12:00 São Paulo time.");
    expect(mondayCountdown(atNoon)).toBe("Monday's verdict published today at 12:00 São Paulo time.");
    expect(mondayCountdown(new Date("2026-10-18T15:00:00.000Z"))).toBe(
      "Monday's verdict publishes tomorrow at 12:00 São Paulo time.",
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
