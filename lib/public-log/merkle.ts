import { createHash } from "node:crypto";

/**
 * Ordered Merkle tree of RFC 6962 §2.1 (Certificate Transparency): the order of the leaves is the
 * order of the gap-free sequence, so moving, removing or changing one event changes the root.
 * leaf = SHA-256(0x00 || data); node = SHA-256(0x01 || left || right); the split is the largest
 * power of two below n. The empty tree is SHA-256 of the empty string.
 */
function sha256(...parts: Uint8Array[]): Buffer {
  const hash = createHash("sha256");
  for (const part of parts) hash.update(part);
  return hash.digest();
}

const LEAF = Uint8Array.of(0);
const NODE = Uint8Array.of(1);

export function leafHash(data: string): Buffer {
  return sha256(LEAF, Buffer.from(data, "utf8"));
}

function largestPowerOfTwoBelow(n: number): number {
  let k = 1;
  while (k * 2 < n) k *= 2;
  return k;
}

function treeHash(leaves: readonly Buffer[]): Buffer {
  if (leaves.length === 1) return leaves[0]!;
  const k = largestPowerOfTwoBelow(leaves.length);
  return sha256(NODE, treeHash(leaves.slice(0, k)), treeHash(leaves.slice(k)));
}

/** Root of the canonical event records, in sequence order. Lower-case hex. */
export function orderedMerkleRoot(records: readonly string[]): string {
  if (records.length === 0) return sha256().toString("hex");
  return treeHash(records.map(leafHash)).toString("hex");
}
