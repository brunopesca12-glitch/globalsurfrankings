import { execFileSync } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SIGNING_KEY_ENV, SigningKeyError, signerFromEnv, verifySignature } from "@/lib/public-log/keys";
import { sealLogIfConfigured } from "@/lib/public-log/run";

const root = path.resolve(__dirname, "..");

describe("the log signing key (Pacote nº 4 instr. 8)", () => {
  it("the log code never writes to the console (no key or signature can end up in Vercel logs)", () => {
    const hits = (() => {
      try {
        return execFileSync("git", ["grep", "--untracked", "-n", "-E", "console\\.", "--", "lib/public-log", "lib/file-sha256.ts"], { cwd: root, encoding: "utf8" }).trim();
      } catch {
        return "";
      }
    })();
    expect(hits).toBe("");
  });

  it("no private key material is in the repository", () => {
    const found = (pattern: string) => {
      try {
        return execFileSync("git", ["grep", "--untracked", "-l", "-F", pattern, "--", ".", ":!tests/public-log-keys.test.ts", ":!node_modules"], { cwd: root, encoding: "utf8" }).trim();
      } catch {
        return "";
      }
    };
    expect(found("BEGIN PRIVATE KEY")).toBe("");
    expect(found("BEGIN EC PRIVATE KEY")).toBe("");
    expect(found("MC4CAQAwBQYDK2Vw")).toBe(""); // DER prefix of every Ed25519 PKCS#8 key, base64
  });

  it("reads the key from the environment, signs, and a bad value never shows up in the error", () => {
    const { privateKey } = generateKeyPairSync("ed25519");
    const pem = privateKey.export({ format: "pem", type: "pkcs8" }).toString();
    const signer = signerFromEnv({ [SIGNING_KEY_ENV]: pem } as unknown as NodeJS.ProcessEnv)!;
    expect(verifySignature(signer.publicKey, "GSR", signer.sign("GSR"))).toBe(true);
    const der = privateKey.export({ format: "der", type: "pkcs8" }).toString("base64");
    expect(signerFromEnv({ [SIGNING_KEY_ENV]: der } as unknown as NodeJS.ProcessEnv)!.publicKey).toBe(signer.publicKey);
    expect(signerFromEnv({} as unknown as NodeJS.ProcessEnv)).toBeNull();

    const secret = "secret-value-that-must-not-leak-0123456789";
    let message = "";
    try {
      signerFromEnv({ [SIGNING_KEY_ENV]: secret } as unknown as NodeJS.ProcessEnv);
    } catch (error) {
      expect(error).toBeInstanceOf(SigningKeyError);
      message = String((error as Error).message) + String((error as Error).stack);
    }
    expect(message).not.toBe("");
    expect(message).not.toContain(secret);
  });

  it("the scheduled seal reports env var names only, never values", async () => {
    expect(await sealLogIfConfigured({} as unknown as NodeJS.ProcessEnv)).toEqual({ status: "not_configured", missing: [SIGNING_KEY_ENV] });
    const secret = "another-secret-value-0123456789";
    const result = await sealLogIfConfigured({ [SIGNING_KEY_ENV]: secret } as unknown as NodeJS.ProcessEnv);
    expect(result.status).toBe("refused");
    expect(JSON.stringify(result)).not.toContain(secret);
  });
});
