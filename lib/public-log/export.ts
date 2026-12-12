import type { PrismaClient } from "@prisma/client";
import { loadChain } from "@/lib/public-log/seal";
import type { LogEnvironment } from "@/lib/public-log/chain";
import type { LogExport } from "../../scripts/public-log-verify";

/** Instr. 7 (a)-(c): every sealed block and event, the public key inside each block, and the stamps. */
export async function buildLogExport(db: Pick<PrismaClient, "$queryRaw" | "publicLogAnchor">, environment: LogEnvironment): Promise<LogExport> {
  const { blocks, events } = await loadChain(db);
  const anchors = await db.publicLogAnchor.findMany({ orderBy: { id: "asc" }, select: { blockN: true, blockHash: true, chainId: true, txHash: true, address: true } });
  return { format: "gsr-log/1", environment, blocks, events, anchors };
}
