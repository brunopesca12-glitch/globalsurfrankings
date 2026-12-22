import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const PREFIX = "enc:v1:";

function keyBytes(secret?: string): Buffer {
  const material = (secret ?? process.env.GSR_DOB_SECRET ?? process.env.AUTH_SECRET ?? "").trim();
  if (!material) throw new Error("Date of birth encryption secret is missing.");
  return createHash("sha256").update(`gsr-dob\n${material}`).digest();
}

/** Encrypt a YYYY-MM-DD date of birth. The ciphertext is what the database stores. */
export function encryptBirthDate(iso: string, secret?: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error("birth date must be YYYY-MM-DD");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyBytes(secret), iv);
  const encrypted = Buffer.concat([cipher.update(iso, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return PREFIX + Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

export function isEncryptedBirthDate(value: string | null | undefined): boolean {
  return typeof value === "string" && value.startsWith(PREFIX);
}

/** Decrypt a stored date of birth. Returns null when the value is missing or not ours. */
export function decryptBirthDate(value: string | null | undefined, secret?: string): string | null {
  if (!value || !isEncryptedBirthDate(value)) return null;
  try {
    const raw = Buffer.from(value.slice(PREFIX.length), "base64url");
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const encrypted = raw.subarray(28);
    const decipher = createDecipheriv("aes-256-gcm", keyBytes(secret), iv);
    decipher.setAuthTag(tag);
    const iso = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
    return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : null;
  } catch {
    return null;
  }
}

export function birthDateFromStored(input: {
  birthDate?: Date | string | null;
  birthDateEnc?: string | null;
}): Date | null {
  const iso = decryptBirthDate(input.birthDateEnc ?? null);
  if (iso) return new Date(`${iso}T00:00:00.000Z`);
  if (input.birthDate instanceof Date && !Number.isNaN(input.birthDate.getTime())) return input.birthDate;
  if (typeof input.birthDate === "string" && /^\d{4}-\d{2}-\d{2}/.test(input.birthDate)) {
    return new Date(`${input.birthDate.slice(0, 10)}T00:00:00.000Z`);
  }
  return null;
}

export function isoFromBirthDate(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  return null;
}
