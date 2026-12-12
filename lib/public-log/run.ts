import { prisma } from "@/lib/db";
import { SIGNING_KEY_ENV, SigningKeyError, signerFromEnv } from "@/lib/public-log/keys";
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
