import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { appendEvent } from "@/lib/public-log/append";
import { AGGREGATION_VERSION } from "@/lib/public-log/aggregation";
import { alertIfAnchorFailed, dailyLogMonitor } from "@/lib/public-log/monitor";
import type { AnchorSigner } from "@/lib/public-log/anchor";
import { isolatedLogSchema } from "./public-log-schema";

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);

describe.skipIf(!local)("alerts: each of the four failures gives exactly one alert (Pacote nº 4 instr. 9)", () => {
  let prisma: PrismaClient;
  let drop: () => Promise<void>;
  const sent: { subject: string; text: string }[] = [];
  const sender = vi.fn(async (message: { subject: string; text: string }) => {
    sent.push(message);
    return true;
  });
  const now = new Date("2046-03-10T12:00:00.000Z");
  const healthySigner: AnchorSigner = {
    chainId: 11155111,
    address: "0x000000000000000000000000000000000000dEaD",
    sendSelf: async () => `0x${"0".repeat(64)}`,
    balanceWei: async () => BigInt(10) ** BigInt(18),
    stampCostWei: async () => BigInt(1000),
  };
  const monitor = (signer: AnchorSigner = healthySigner) =>
    dailyLogMonitor(prisma, { now, environment: "test", sender, signer, sealConfigured: true });
  const kinds = async () => (await prisma.publicLogAlert.findMany({ orderBy: { id: "asc" } })).map((row) => row.kind);

  beforeAll(async () => {
    ({ prisma, drop } = await isolatedLogSchema(databaseUrl, `publog_alerts_${process.pid}`));
  });
  afterAll(async () => drop?.());

  it("a healthy log raises nothing", async () => {
    expect((await monitor()).alerts).toBe(0);
    expect(sent).toHaveLength(0);
  });

  it("(a) a failed stamp: one alert, however many times it is reported that week", async () => {
    await alertIfAnchorFailed(prisma, sender, { status: "failed", reason: "stamp transaction failed" }, now);
    await alertIfAnchorFailed(prisma, sender, { status: "failed", reason: "stamp transaction failed" }, now);
    await alertIfAnchorFailed(prisma, sender, { status: "anchored", blockN: 1, txHash: "0x", explorer: null }, now);
    expect(await kinds()).toEqual(["anchor_failed"]);
    expect(sent).toHaveLength(1);
  });

  it("(b) sealing late beyond the limit: one alert", async () => {
    await prisma.$executeRaw`INSERT INTO "PublicLogEvent" ("type", "tsUtc", "content", "contentHash")
      VALUES ('wave_withdrawal', ${new Date(now.getTime() - 9 * 24 * 3600 * 1000)}, '{"entry":"x"}', ${"a".repeat(64)})`;
    await monitor();
    await monitor();
    expect(await kinds()).toEqual(["anchor_failed", "seal_late"]);
    expect(sent).toHaveLength(2);
  });

  it("(c) the daily recompute diverges from what was published: one alert", async () => {
    await appendEvent(prisma, "result", {
      version: 1,
      run: { id: "run-x", isoYear: 2046, isoWeek: 9 },
      asOfMs: now.getTime(),
      quorum: 7,
      aggregation: { version: AGGREGATION_VERSION, commit: null },
      dutyHeld: [],
      excluded: [],
      boardsBefore: {},
      output: { version: AGGREGATION_VERSION, boardsAfter: { k: [{ entry: "ghost", place: 1 }] }, placed: [], held: [] },
      outputSha256: "0".repeat(64),
    });
    const first = await monitor();
    expect(first.diverged).toBe("result of run run-x does not recompute");
    await monitor();
    expect(await kinds()).toEqual(["anchor_failed", "seal_late", "check_diverged"]);
    expect(sent).toHaveLength(3);
  });

  it("(d) the stamp wallet below the cost of 20 stamps: one alert", async () => {
    const poor = { ...healthySigner, balanceWei: async () => BigInt(19_999), stampCostWei: async () => BigInt(1000) };
    await monitor(poor);
    await monitor(poor);
    expect(await kinds()).toEqual(["anchor_failed", "seal_late", "check_diverged", "balance_low"]);
    expect(sent).toHaveLength(4);
    for (const message of sent) expect(message.text).not.toMatch(/BEGIN|PRIVATE|0x[0-9a-f]{64}/i);
  });
});
