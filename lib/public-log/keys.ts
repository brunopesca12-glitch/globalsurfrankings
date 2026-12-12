import { createPrivateKey, createPublicKey, sign as edSign, verify as edVerify, type KeyObject } from "node:crypto";

/**
 * Pacote nº 4, instr. 8: the signing key lives only in the environment (Vercel encrypted env, one value
 * per environment). It is never in the repository, never logged, never returned, never in an error
 * message. Tests generate throwaway keys in memory.
 */
export const SIGNING_KEY_ENV = "GSR_LOG_SIGNING_KEY";

export class SigningKeyError extends Error {}

export type Signer = {
  /** Raw 32-byte Ed25519 public key, base64url (RFC 8037 "x"). Safe to publish. */
  publicKey: string;
  sign(message: string): string;
};

function parsePrivateKey(raw: string): KeyObject {
  const text = raw.trim();
  try {
    if (text.startsWith("-----BEGIN")) return createPrivateKey({ key: text, format: "pem" });
    return createPrivateKey({ key: Buffer.from(text, "base64"), format: "der", type: "pkcs8" });
  } catch {
    // Never include the value or the parser's message (it can quote input) in the error.
    throw new SigningKeyError("the log signing key is not a valid PKCS#8 key");
  }
}

export function publicKeyOf(key: KeyObject): string {
  const jwk = createPublicKey(key).export({ format: "jwk" }) as { kty?: string; crv?: string; x?: string };
  if (jwk.kty !== "OKP" || jwk.crv !== "Ed25519" || !jwk.x) throw new SigningKeyError("the log signing key is not Ed25519");
  return jwk.x;
}

export function signerFromKey(key: KeyObject): Signer {
  const publicKey = publicKeyOf(key);
  return {
    publicKey,
    sign: (message) => edSign(null, Buffer.from(message, "utf8"), key).toString("base64url"),
  };
}

/** The signer for this deployment, or null when the key is not configured. Reads the value once, never echoes it. */
export function signerFromEnv(env: NodeJS.ProcessEnv = process.env): Signer | null {
  const raw = env[SIGNING_KEY_ENV];
  if (!raw || !raw.trim()) return null;
  return signerFromKey(parsePrivateKey(raw));
}

export function verifySignature(publicKey: string, message: string, signature: string): boolean {
  try {
    const key = createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: publicKey }, format: "jwk" });
    return edVerify(null, Buffer.from(message, "utf8"), key, Buffer.from(signature, "base64url"));
  } catch {
    return false;
  }
}
