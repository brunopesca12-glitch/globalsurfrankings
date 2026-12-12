/**
 * Pacote nº 4, instr. 3: SHA-256 of the original file, computed in the browser while it uploads.
 * Browser-safe (no Node imports). Files up to WEB_CRYPTO_MAX_BYTES go through Web Crypto
 * (crypto.subtle.digest) in one call; larger files (the cap is 512 MB, lib/upload-limit.ts:6) are hashed
 * in 8 MB slices with an incremental SHA-256 (FIPS 180-4) so a phone never holds the whole file twice.
 * Both paths give the same digest (tests/public-log-file-hash.test.ts).
 */
export const WEB_CRYPTO_MAX_BYTES = 64 * 1024 * 1024;
export const HASH_SLICE_BYTES = 8 * 1024 * 1024;

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
  0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
  0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
  0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/** Incremental SHA-256. */
export class Sha256 {
  private h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  private block = new Uint8Array(64);
  private blockLength = 0;
  private bytes = 0;
  private w = new Uint32Array(64);

  update(data: Uint8Array): this {
    let offset = 0;
    this.bytes += data.length;
    if (this.blockLength > 0) {
      const take = Math.min(64 - this.blockLength, data.length);
      this.block.set(data.subarray(0, take), this.blockLength);
      this.blockLength += take;
      offset = take;
      if (this.blockLength === 64) {
        this.compress(this.block, 0);
        this.blockLength = 0;
      }
    }
    while (offset + 64 <= data.length) {
      this.compress(data, offset);
      offset += 64;
    }
    if (offset < data.length) {
      this.block.set(data.subarray(offset), 0);
      this.blockLength = data.length - offset;
    }
    return this;
  }

  digestHex(): string {
    const bitLength = this.bytes * 8;
    const pad = new Uint8Array(((this.blockLength < 56 ? 56 : 120) - this.blockLength) + 8);
    pad[0] = 0x80;
    const view = new DataView(pad.buffer);
    view.setUint32(pad.length - 8, Math.floor(bitLength / 0x100000000));
    view.setUint32(pad.length - 4, bitLength >>> 0);
    this.update(pad);
    let hex = "";
    for (const word of this.h) hex += word.toString(16).padStart(8, "0");
    return hex;
  }

  private compress(data: Uint8Array, offset: number) {
    const w = this.w;
    for (let i = 0; i < 16; i += 1) {
      const j = offset + i * 4;
      w[i] = ((data[j]! << 24) | (data[j + 1]! << 16) | (data[j + 2]! << 8) | data[j + 3]!) >>> 0;
    }
    for (let i = 16; i < 64; i += 1) {
      const a = w[i - 15]!;
      const b = w[i - 2]!;
      const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
      const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = this.h as unknown as number[];
    for (let i = 0; i < 64; i += 1) {
      const S1 = ((e! >>> 6) | (e! << 26)) ^ ((e! >>> 11) | (e! << 21)) ^ ((e! >>> 25) | (e! << 7));
      const ch = (e! & f!) ^ (~e! & g!);
      const t1 = (h! + S1 + ch + K[i]! + w[i]!) >>> 0;
      const S0 = ((a! >>> 2) | (a! << 30)) ^ ((a! >>> 13) | (a! << 19)) ^ ((a! >>> 22) | (a! << 10));
      const maj = (a! & b!) ^ (a! & c!) ^ (b! & c!);
      const t2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d! + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    const s = this.h;
    s[0] = (s[0]! + a!) >>> 0;
    s[1] = (s[1]! + b!) >>> 0;
    s[2] = (s[2]! + c!) >>> 0;
    s[3] = (s[3]! + d!) >>> 0;
    s[4] = (s[4]! + e!) >>> 0;
    s[5] = (s[5]! + f!) >>> 0;
    s[6] = (s[6]! + g!) >>> 0;
    s[7] = (s[7]! + h!) >>> 0;
  }
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Lower-case hex SHA-256 of the file. Null when the browser has no Web Crypto (the server still hashes). */
export async function fileSha256Hex(
  file: Blob,
  options: { webCryptoMaxBytes?: number; sliceBytes?: number; subtle?: SubtleCrypto | null } = {},
): Promise<string | null> {
  const subtle = options.subtle === undefined ? globalThis.crypto?.subtle ?? null : options.subtle;
  const limit = options.webCryptoMaxBytes ?? WEB_CRYPTO_MAX_BYTES;
  if (subtle && file.size <= limit) return toHex(await subtle.digest("SHA-256", await file.arrayBuffer()));
  const hash = new Sha256();
  const slice = options.sliceBytes ?? HASH_SLICE_BYTES;
  for (let start = 0; start < file.size; start += slice) {
    hash.update(new Uint8Array(await file.slice(start, Math.min(file.size, start + slice)).arrayBuffer()));
  }
  return hash.digestHex();
}

export type ClientHashDecision = "match" | "missing" | "mismatch";

/**
 * Server side: the browser's hash against the hash of the stored original that the server read back.
 * A different hash is refused (instr. 3: "Se divergir, rejeitar"). A missing one (old page, no file
 * picker path, no Web Crypto) is accepted and logged as null: the server hash still goes to the log.
 */
export function clientHashDecision(client: unknown, server: string | null): ClientHashDecision {
  const value = typeof client === "string" ? client.trim().toLowerCase() : "";
  if (!/^[0-9a-f]{64}$/.test(value)) return "missing";
  if (!server) return "missing";
  return value === server.toLowerCase() ? "match" : "mismatch";
}
