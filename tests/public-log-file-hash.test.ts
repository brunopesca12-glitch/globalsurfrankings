import { createHash, randomBytes, webcrypto } from "node:crypto";
import { describe, expect, it } from "vitest";
import { Sha256, clientHashDecision, fileSha256Hex } from "@/lib/file-sha256";

const nodeSha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

describe("browser SHA-256 of the original (Pacote nº 4 instr. 3)", () => {
  it("the incremental hash equals node's for edge lengths and any slicing", () => {
    for (const length of [0, 1, 55, 56, 63, 64, 65, 119, 120, 1000, 100_003]) {
      const bytes = randomBytes(length);
      const hash = new Sha256();
      for (let start = 0; start < length; start += 37) hash.update(bytes.subarray(start, start + 37));
      expect(hash.digestHex()).toBe(nodeSha(bytes));
    }
    expect(new Sha256().update(new TextEncoder().encode("abc")).digestHex()).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("Web Crypto and the sliced path give the server's hash of the same file", async () => {
    const bytes = randomBytes(300_001);
    const file = new Blob([bytes]);
    const subtle = webcrypto.subtle as unknown as SubtleCrypto;
    expect(await fileSha256Hex(file, { subtle })).toBe(nodeSha(bytes));
    // Above the Web Crypto size limit (or without Web Crypto) the browser hashes in slices.
    expect(await fileSha256Hex(file, { subtle, webCryptoMaxBytes: 1000, sliceBytes: 4096 })).toBe(nodeSha(bytes));
    expect(await fileSha256Hex(file, { subtle: null, sliceBytes: 65_536 })).toBe(nodeSha(bytes));
  });

  it("server decision: same hash passes, a different one is refused, a missing one is logged as null", () => {
    const server = nodeSha(new Uint8Array([1, 2, 3]));
    expect(clientHashDecision(server, server)).toBe("match");
    expect(clientHashDecision(server.toUpperCase(), server)).toBe("match");
    expect(clientHashDecision(nodeSha(new Uint8Array([1, 2, 4])), server)).toBe("mismatch");
    expect(clientHashDecision(null, server)).toBe("missing");
    expect(clientHashDecision("not-a-hash", server)).toBe("missing");
  });
});
