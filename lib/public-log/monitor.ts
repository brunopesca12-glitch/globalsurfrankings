import type { PrismaClient } from "@prisma/client";
import { judgingWeek } from "@/lib/iso-week";
import { verifyChain } from "@/lib/public-log/chain";
import { loadChain } from "@/lib/public-log/seal";
import { checkOpenings, replayRun, type LogRow, type ResultContent } from "@/lib/public-log/from-log";
import { raiseAlert, type AlertSender } from "@/lib/public-log/alerts";
import { anchorData, type AnchorRun, type AnchorSigner } from "@/lib/public-log/anchor";
import type { LogEnvironment } from "@/lib/public-log/chain";

type Db = Pick<PrismaClient, "$queryRaw" | "$executeRaw">;

/**
 * Sealing runs in the Monday job (one scheduled task, ORDEM 12/12 nº 1), so an event normally waits up to
 * 7 days. Late = an unsealed event older than 8 days: a Monday seal was missed.
 */
export const SEAL_LATE_LIMIT_MS = 8 * 24 * 60 * 60 * 1000;
/** Instr. 9 (d), the package's suggestion: the cost of 20 stamps. */
export const LOW_BALANCE_STAMPS = 20;

function weekKey(now: Date): string {
  const week = judgingWeek(now);
  return `${week.isoYear}-W${String(week.isoWeek).padStart(2, "0")}`;
}

/** Instr. 5: recompute from zero and compare with what was published. First problem, or null. */
export async function dailyCheck(db: Db, environment: LogEnvironment): Promise<string | null> {
  const { blocks, events } = await loadChain(db);
  if (blocks.length > 0) {
    const chain = verifyChain(blocks, events, { expectedEnvironment: environment });
    if (!chain.ok) {
      const at = chain.failure.kind === "event" ? `event ${chain.failure.seq}` : `block ${chain.failure.n}`;
      return `chain: ${at}: ${chain.failure.reason}`;
    }
  }
  const all = await db.$queryRaw<{ type: string; content: string }[]>`
    SELECT "type"::text AS "type", "content" FROM "PublicLogEvent" ORDER BY "id"`;
  const rows: LogRow[] = all.map((row) => ({ tipo: row.type, conteudo: row.content }));
  const opening = checkOpenings(rows);
  if (opening) return `ballot opening at log row ${opening.index + 1}: ${opening.reason}`;
  for (const row of rows) {
    if (row.tipo !== "result") continue;
    const runId = (JSON.parse(row.conteudo) as ResultContent).run.id;
    if (!replayRun(rows, runId).match) return `result of run ${runId} does not recompute`;
  }
  return null;
}

export async function oldestUnsealedAt(db: Db): Promise<Date | null> {
  const rows = await db.$queryRaw<{ tsUtc: Date }[]>`
    SELECT e."tsUtc" FROM "PublicLogEvent" e
    WHERE NOT EXISTS (SELECT 1 FROM "PublicLogSeq" s WHERE s."eventId" = e."id")
    ORDER BY e."id" LIMIT 1`;
  return rows[0]?.tsUtc ?? null;
}

/** The daily job: (b) late sealing, (c) divergence, (d) low balance. Each raises at most one alert per key. */
export async function dailyLogMonitor(
  db: Db,
  input: { now: Date; environment: LogEnvironment; sender: AlertSender | null; signer: AnchorSigner | null; sealConfigured: boolean },
): Promise<{ diverged: string | null; late: boolean; lowBalance: boolean | null; alerts: number }> {
  let alerts = 0;
  let diverged: string | null;
  try {
    diverged = await dailyCheck(db, input.environment);
  } catch {
    diverged = "the check could not read the log";
  }
  if (diverged) {
    const raised = await raiseAlert(db, input.sender, { kind: "check_diverged", key: diverged, detail: `The daily check of the public log failed: ${diverged}. Monday publication is blocked until it is fixed.` });
    if (raised.raised) alerts += 1;
  }
  let late = false;
  if (input.sealConfigured) {
    const oldest = await oldestUnsealedAt(db);
    late = oldest != null && input.now.getTime() - oldest.getTime() > SEAL_LATE_LIMIT_MS;
    if (late) {
      const raised = await raiseAlert(db, input.sender, { kind: "seal_late", key: oldest!.toISOString(), detail: `Public log events are waiting to be sealed since ${oldest!.toISOString()} (limit 8 days).` });
      if (raised.raised) alerts += 1;
    }
  }
  let lowBalance: boolean | null = null;
  if (input.signer) {
    try {
      const [balance, cost] = await Promise.all([input.signer.balanceWei(), input.signer.stampCostWei(anchorData(0, "0".repeat(64)))]);
      lowBalance = balance < cost * BigInt(LOW_BALANCE_STAMPS);
    } catch {
      lowBalance = null;
    }
    if (lowBalance) {
      const raised = await raiseAlert(db, input.sender, { kind: "balance_low", key: weekKey(input.now), detail: `The stamp wallet holds less than the cost of ${LOW_BALANCE_STAMPS} stamps.` });
      if (raised.raised) alerts += 1;
    }
  }
  return { diverged, late, lowBalance, alerts };
}

/** (a) A stamp that failed, from the Monday job: one alert for that week. */
export async function alertIfAnchorFailed(db: Db, sender: AlertSender | null, run: AnchorRun, now: Date): Promise<boolean> {
  if (run.status !== "failed") return false;
  return (await raiseAlert(db, sender, { kind: "anchor_failed", key: weekKey(now), detail: `The weekly stamp failed (${run.reason}). The next stamp covers it (Art. 52).` })).raised;
}
