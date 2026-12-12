/** The stamp's data field, without any chain library (the single-file checker bundles this). */
export const ANCHOR_PREFIX = "GSR1";

export function anchorText(blockN: number, blockHash: string): string {
  if (!Number.isSafeInteger(blockN) || blockN < 0 || !/^[0-9a-f]{64}$/.test(blockHash)) throw new Error("anchor: bad block");
  return `${ANCHOR_PREFIX}:${blockN}:${blockHash}`;
}

export function anchorData(blockN: number, blockHash: string): `0x${string}` {
  return `0x${Buffer.from(anchorText(blockN, blockHash), "utf8").toString("hex")}`;
}

/** Reads a stamp back from a transaction's data field; null when it is not a GSR1 stamp. */
export function parseAnchorData(data: string): { blockN: number; blockHash: string } | null {
  if (!/^0x([0-9a-fA-F]{2})*$/.test(data)) return null;
  const text = Buffer.from(data.slice(2), "hex").toString("utf8");
  const match = /^GSR1:(0|[1-9][0-9]*):([0-9a-f]{64})$/.exec(text);
  return match ? { blockN: Number(match[1]), blockHash: match[2]! } : null;
}
