import { describe, expect, it, vi } from "vitest";
import { parseTransaction, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { sepolia } from "viem/chains";
import {
  ANCHOR_CHAIN_ENV,
  ANCHOR_KEY_ENV,
  ANCHOR_RPC_ENV,
  AnchorConfigError,
  anchorData,
  anchorLastBlock,
  anchorSignerFromEnv,
  explorerTxUrl,
  parseAnchorData,
  type AnchorSigner,
} from "@/lib/public-log/anchor";

const hash = "ab".repeat(32);

describe("weekly stamp on a public chain (Pacote nº 4 instr. 6, ORDEM 12/12 nº 1)", () => {
  it("the data field is GSR1, the block number and the block hash, and reads back", () => {
    expect(Buffer.from(anchorData(57, hash).slice(2), "hex").toString("utf8")).toBe(`GSR1:57:${hash}`);
    expect(parseAnchorData(anchorData(57, hash))).toEqual({ blockN: 57, blockHash: hash });
    expect(parseAnchorData("0x1234")).toBeNull();
    expect(explorerTxUrl(sepolia.id, `0x${"1".repeat(64)}`)).toBe(`https://sepolia.etherscan.io/tx/0x${"1".repeat(64)}`);
  });

  it("a local signer makes a plain self-transfer of value 0 carrying the stamp (no contract)", async () => {
    const account = privateKeyToAccount(generatePrivateKey()); // throwaway, in memory, never funded
    const data = anchorData(3, hash);
    const signed = await account.signTransaction({
      chainId: sepolia.id, type: "eip1559", to: account.address, value: BigInt(0), data, nonce: 0, gas: BigInt(30_000),
      maxFeePerGas: BigInt(2_000_000_000), maxPriorityFeePerGas: BigInt(1_000_000_000),
    });
    const tx = parseTransaction(signed);
    expect(tx.to?.toLowerCase()).toBe(account.address.toLowerCase());
    expect(tx.value ?? BigInt(0)).toBe(BigInt(0));
    expect(tx.chainId).toBe(sepolia.id);
    expect(parseAnchorData(tx.data as Hex)).toEqual({ blockN: 3, blockHash: hash });
  });

  it("is off without its env vars, and staging can never stamp on mainnet; errors never echo the key", () => {
    expect(anchorSignerFromEnv({} as unknown as NodeJS.ProcessEnv, "staging")).toBeNull();
    const key = generatePrivateKey();
    const env = (chain: string) => ({ [ANCHOR_RPC_ENV]: "http://127.0.0.1:9", [ANCHOR_KEY_ENV]: key, [ANCHOR_CHAIN_ENV]: chain }) as unknown as NodeJS.ProcessEnv;
    expect(anchorSignerFromEnv(env(String(sepolia.id)), "staging")?.chainId).toBe(sepolia.id);
    for (const [chain, environment] of [["1", "staging"], [String(sepolia.id), "production"], ["1", "test"]] as const) {
      let message = "";
      try {
        anchorSignerFromEnv(env(chain), environment);
      } catch (error) {
        expect(error).toBeInstanceOf(AnchorConfigError);
        message = String(error) + String((error as Error).stack);
      }
      expect(message).not.toBe("");
      expect(message).not.toContain(key.slice(2));
    }
  });

  it("stamps the last sealed block once; a failing send reports a fixed reason", async () => {
    const rows: Record<string, unknown>[] = [];
    const db = {
      publicLogBlock: { findFirst: vi.fn(async () => ({ n: 4, hash, environment: "staging" })) },
      publicLogAnchor: {
        findFirst: vi.fn(async () => (rows.length > 0 ? { id: BigInt(1) } : null)),
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => rows.push(data)),
      },
    };
    const sent: Hex[] = [];
    const signer: AnchorSigner = {
      chainId: sepolia.id,
      address: "0x000000000000000000000000000000000000dEaD",
      sendSelf: async (data) => {
        sent.push(data);
        return `0x${"c".repeat(64)}`;
      },
      balanceWei: async () => BigInt(0),
      stampCostWei: async () => BigInt(1),
    };
    const first = await anchorLastBlock(db as never, signer, "staging");
    expect(first).toEqual({ status: "anchored", blockN: 4, txHash: `0x${"c".repeat(64)}`, explorer: `https://sepolia.etherscan.io/tx/0x${"c".repeat(64)}` });
    expect(parseAnchorData(sent[0]!)).toEqual({ blockN: 4, blockHash: hash });
    expect(await anchorLastBlock(db as never, signer, "staging")).toEqual({ status: "nothing_new", blockN: 4 });
    expect(sent).toHaveLength(1);

    const broken = { ...signer, sendSelf: async () => { throw new Error(`rpc said no to key ${"9".repeat(64)}`); } };
    rows.length = 0;
    const failed = await anchorLastBlock(db as never, broken, "staging");
    expect(failed).toEqual({ status: "failed", reason: "stamp transaction failed" });
    expect(await anchorLastBlock(db as never, signer, "production")).toEqual({ status: "failed", reason: "wrong chain for this environment" });
  });
});
