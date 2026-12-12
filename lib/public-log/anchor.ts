import { createPublicClient, createWalletClient, http, type Hex } from "viem";
import { anchorData } from "@/lib/public-log/anchor-data";
export { ANCHOR_PREFIX, anchorData, anchorText, parseAnchorData } from "@/lib/public-log/anchor-data";
import { privateKeyToAccount } from "viem/accounts";
import { mainnet, sepolia } from "viem/chains";
import type { PrismaClient } from "@prisma/client";
import type { LogEnvironment } from "@/lib/public-log/chain";

/**
 * Pacote nº 4 instr. 6 with ORDEM 12/12 nº 1: once a week, Monday with the result, one plain Ethereum
 * transaction from the stamp wallet to itself, value 0, whose data field is the UTF-8 text
 * "GSR1:<block number>:<block hash>". No contract, no token, no user wallet. Ethereum L1 in production,
 * Sepolia in staging. The wallet key lives only in the environment; it is never logged or returned.
 */
export const ANCHOR_RPC_ENV = "GSR_ANCHOR_RPC_URL";
export const ANCHOR_KEY_ENV = "GSR_ANCHOR_PRIVATE_KEY";
export const ANCHOR_CHAIN_ENV = "GSR_ANCHOR_CHAIN_ID";

/** The only chain each environment may stamp on. Staging can never stamp on mainnet, nor production on a testnet. */
export const ANCHOR_CHAIN: Record<LogEnvironment, number | null> = {
  production: mainnet.id,
  staging: sepolia.id,
  development: sepolia.id,
  test: null,
};

export function explorerTxUrl(chainId: number, txHash: string): string | null {
  if (chainId === mainnet.id) return `https://etherscan.io/tx/${txHash}`;
  if (chainId === sepolia.id) return `https://sepolia.etherscan.io/tx/${txHash}`;
  return null;
}

export class AnchorConfigError extends Error {}

/** What the stamp needs from a wallet. The real one uses viem; tests use a local or mock signer. */
export type AnchorSigner = {
  chainId: number;
  address: string;
  /** Sends value 0 to `address` itself with this data. Returns the transaction hash. */
  sendSelf(data: Hex): Promise<Hex>;
  balanceWei(): Promise<bigint>;
  /** Cost of one stamp at the current gas price, in wei. */
  stampCostWei(data: Hex): Promise<bigint>;
};

export function anchorSignerFromEnv(env: NodeJS.ProcessEnv, environment: LogEnvironment): AnchorSigner | null {
  const rpc = env[ANCHOR_RPC_ENV]?.trim();
  const key = env[ANCHOR_KEY_ENV]?.trim();
  const chainText = env[ANCHOR_CHAIN_ENV]?.trim();
  if (!rpc || !key || !chainText) return null;
  const chainId = Number(chainText);
  const allowed = ANCHOR_CHAIN[environment];
  if (allowed == null || chainId !== allowed) throw new AnchorConfigError(`${ANCHOR_CHAIN_ENV} is not the chain for ${environment}`);
  if (!/^0x[0-9a-fA-F]{64}$/.test(key)) throw new AnchorConfigError(`${ANCHOR_KEY_ENV} is not a 32-byte hex key`);
  const chain = chainId === mainnet.id ? mainnet : sepolia;
  const account = privateKeyToAccount(key as Hex);
  const transport = http(rpc, { timeout: 20_000, retryCount: 1 });
  const wallet = createWalletClient({ account, chain, transport });
  const reader = createPublicClient({ chain, transport });
  return {
    chainId,
    address: account.address,
    sendSelf: (data) => wallet.sendTransaction({ account, chain, to: account.address, value: BigInt(0), data }),
    balanceWei: () => reader.getBalance({ address: account.address }),
    stampCostWei: async (data) => {
      const [gas, fees] = await Promise.all([
        reader.estimateGas({ account: account.address, to: account.address, value: BigInt(0), data }),
        reader.estimateFeesPerGas(),
      ]);
      return gas * (fees.maxFeePerGas ?? fees.gasPrice ?? BigInt(0));
    },
  };
}

type Db = Pick<PrismaClient, "publicLogBlock" | "publicLogAnchor">;

export type AnchorRun =
  | { status: "anchored"; blockN: number; txHash: string; explorer: string | null }
  | { status: "nothing_new"; blockN: number | null }
  | { status: "failed"; reason: string };

/** Stamp the last sealed block once. Never throws; a failure is reported and alerted by the caller. */
export async function anchorLastBlock(db: Db, signer: AnchorSigner, environment: LogEnvironment): Promise<AnchorRun> {
  try {
    if (ANCHOR_CHAIN[environment] !== signer.chainId) return { status: "failed", reason: "wrong chain for this environment" };
    const last = await db.publicLogBlock.findFirst({ orderBy: { n: "desc" }, select: { n: true, hash: true, environment: true } });
    if (!last) return { status: "nothing_new", blockN: null };
    if (last.environment !== environment) return { status: "failed", reason: "last block belongs to another environment" };
    const done = await db.publicLogAnchor.findFirst({ where: { blockN: last.n, chainId: signer.chainId }, select: { id: true } });
    if (done) return { status: "nothing_new", blockN: last.n };
    const data = anchorData(last.n, last.hash);
    const txHash = (await signer.sendSelf(data)).toLowerCase();
    await db.publicLogAnchor.create({
      data: { blockN: last.n, blockHash: last.hash, environment, chainId: signer.chainId, address: signer.address, txHash, data },
    });
    return { status: "anchored", blockN: last.n, txHash, explorer: explorerTxUrl(signer.chainId, txHash) };
  } catch {
    // RPC errors can quote the request; report a fixed reason only.
    return { status: "failed", reason: "stamp transaction failed" };
  }
}
