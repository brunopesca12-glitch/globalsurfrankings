import { prisma } from "@/lib/db";
import { SIGNING_KEY_ENV, SigningKeyError, signerFromEnv } from "@/lib/public-log/keys";
import {
  ANCHOR_CHAIN_ENV,
  ANCHOR_KEY_ENV,
  ANCHOR_RPC_ENV,
  AnchorConfigError,
  anchorLastBlock,
  anchorSignerFromEnv,
  type AnchorRun,
} from "@/lib/public-log/anchor";
import { alertSenderFromEnv, raiseAlert } from "@/lib/public-log/alerts";
import { alertIfAnchorFailed, dailyCheck, dailyLogMonitor } from "@/lib/public-log/monitor";
import { CONSTITUTION_HASH_ENV, SealRefused, constitutionHashFromEnv, logEnvironment, sealPending } from "@/lib/public-log/seal";

export type SealRun =
  | { status: "sealed"; blocks: number; lastBlock: number | null }
  | { status: "not_configured"; missing: string[] }
  | { status: "refused" | "failed"; reason: string };

/**
 * The scheduled seal. Runs from the Monday cron (lib/verdict.ts results first, then this), never from a
 * user request. Reports env var NAMES only, never values. A failure never undoes the Monday results.
 */
export async function sealLogIfConfigured(env: NodeJS.ProcessEnv = process.env): Promise<SealRun> {
  let signer;
  try {
    signer = signerFromEnv(env);
  } catch (error) {
    return { status: "refused", reason: error instanceof SigningKeyError ? error.message : "signing key unreadable" };
  }
  if (!signer) return { status: "not_configured", missing: [SIGNING_KEY_ENV] };
  try {
    const results = await sealPending(prisma, {
      signer,
      environment: logEnvironment(env),
      constitutionSha256: constitutionHashFromEnv(env),
    });
    const last = results.at(-1);
    return { status: "sealed", blocks: results.length, lastBlock: last && last.sealed ? last.block : null };
  } catch (error) {
    if (error instanceof SealRefused) {
      if (/genesis/.test(error.message)) return { status: "not_configured", missing: [CONSTITUTION_HASH_ENV] };
      return { status: "refused", reason: error.message };
    }
    return { status: "failed", reason: "seal failed" };
  }
}

export type AnchorReport = AnchorRun | { status: "not_configured"; missing: string[] } | { status: "refused"; reason: string };

/** The weekly stamp, Monday after the seal (ORDEM 12/12 nº 1). Env var NAMES only in the report. */
export async function anchorLogIfConfigured(env: NodeJS.ProcessEnv = process.env, now = new Date()): Promise<AnchorReport> {
  const environment = logEnvironment(env);
  let signer;
  try {
    signer = anchorSignerFromEnv(env, environment);
  } catch (error) {
    const reason = error instanceof AnchorConfigError ? error.message : "stamp wallet unreadable";
    await alertIfAnchorFailed(prisma, alertSenderFromEnv(env), { status: "failed", reason }, now);
    return { status: "refused", reason };
  }
  if (!signer) {
    return { status: "not_configured", missing: [ANCHOR_RPC_ENV, ANCHOR_KEY_ENV, ANCHOR_CHAIN_ENV].filter((name) => !env[name]?.trim()) };
  }
  const run = await anchorLastBlock(prisma, signer, environment);
  await alertIfAnchorFailed(prisma, alertSenderFromEnv(env), run, now);
  return run;
}

/** The daily job (instr. 5 daily check + instr. 9 alerts). Never throws into the caller. */
export async function monitorLogDaily(env: NodeJS.ProcessEnv = process.env, now = new Date()) {
  const environment = logEnvironment(env);
  let signer = null;
  try {
    signer = anchorSignerFromEnv(env, environment);
  } catch {
    signer = null;
  }
  try {
    return await dailyLogMonitor(prisma, {
      now,
      environment,
      sender: alertSenderFromEnv(env),
      signer,
      sealConfigured: Boolean(env[SIGNING_KEY_ENV]?.trim()),
    });
  } catch {
    return { failed: true as const };
  }
}

/** Instr. 5: "se divergir, bloqueia a publicação e avisa". The Monday job runs this before the results. */
export async function logCheckBeforePublish(env: NodeJS.ProcessEnv = process.env): Promise<string | null> {
  let diverged: string | null;
  try {
    diverged = await dailyCheck(prisma, logEnvironment(env));
  } catch {
    diverged = "the check could not read the log";
  }
  if (diverged) {
    await raiseAlert(prisma, alertSenderFromEnv(env), {
      kind: "check_diverged",
      key: diverged,
      detail: `The check of the public log failed: ${diverged}. Monday publication is blocked until it is fixed.`,
    });
  }
  return diverged;
}
