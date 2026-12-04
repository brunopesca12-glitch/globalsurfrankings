import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

/**
 * Interactive transactions on the serverless pool. Prisma waits only 2 s for a
 * connection (`maxWait`) and 5 s for the body (`timeout`) unless told otherwise.
 * With the database an ocean away and several judges on one function instance,
 * 2 s is too short. A pool that is busy for 3 s is slow, not broken.
 */
export const SHORT_TX_OPTIONS = { maxWait: 8_000, timeout: 8_000 } as const;

/** P2028: could not start, or the transaction closed. P2034: write conflict or deadlock. */
export function isRetryableTxError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P2028" || error.code === "P2034")
  );
}

/**
 * Run an IDEMPOTENT transaction, and run it once more if it fails to start or
 * is rolled back by a conflict. Only for bodies that recheck their own state
 * inside the transaction and write with skipDuplicates or guarded updates.
 * Never use it for a body that appends or counts without a guard.
 */
export async function idempotentTransaction<T>(
  body: (tx: Prisma.TransactionClient) => Promise<T>,
  client: Pick<typeof prisma, "$transaction"> = prisma,
): Promise<T> {
  try {
    return await client.$transaction(body, SHORT_TX_OPTIONS);
  } catch (error) {
    if (!isRetryableTxError(error)) throw error;
    return await client.$transaction(body, SHORT_TX_OPTIONS);
  }
}
