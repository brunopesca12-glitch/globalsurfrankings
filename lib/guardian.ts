import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { TERMS_VERSION } from "@/lib/legal";

export const GUARDIAN_ACCEPT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const GUARDIAN_DELETE_TTL_MS = 365 * 24 * 60 * 60 * 1000;

export type GuardianPurpose = "ACCEPT" | "DELETE";

export type GuardianPayload = {
  purpose: GuardianPurpose;
  userId: string;
  exp: number;
  nonce: string;
};

export function hashGuardianToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function subjectEmailHash(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

export function guardianSecret(env: NodeJS.ProcessEnv = process.env): string {
  const secret = (env.AUTH_SECRET || env.NEXTAUTH_SECRET || "").trim();
  if (secret) return secret;
  if (env.VERCEL_ENV === "production" || env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET is required to sign guardian links.");
  }
  return "dev-guardian-secret";
}

export function issueGuardianToken(input: {
  userId: string;
  purpose: GuardianPurpose;
  secret: string;
  now?: Date;
  ttlMs?: number;
}): { token: string; tokenHash: string; expiresAt: Date } {
  const now = input.now ?? new Date();
  const ttl = input.ttlMs ?? (input.purpose === "ACCEPT" ? GUARDIAN_ACCEPT_TTL_MS : GUARDIAN_DELETE_TTL_MS);
  const payload: GuardianPayload = {
    purpose: input.purpose,
    userId: input.userId,
    exp: now.getTime() + ttl,
    nonce: randomBytes(16).toString("base64url"),
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", input.secret).update(body).digest("base64url");
  const token = `${body}.${sig}`;
  return { token, tokenHash: hashGuardianToken(token), expiresAt: new Date(payload.exp) };
}

export function verifyGuardianToken(
  token: string,
  secret: string,
  now = new Date(),
): { ok: true; payload: GuardianPayload } | { ok: false; reason: "bad-signature" | "malformed" | "expired" } {
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { ok: false, reason: "malformed" };
  const [body, sig] = parts;
  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return { ok: false, reason: "bad-signature" };
  let payload: GuardianPayload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as GuardianPayload;
  } catch {
    return { ok: false, reason: "malformed" };
  }
  if (!payload || (payload.purpose !== "ACCEPT" && payload.purpose !== "DELETE")) {
    return { ok: false, reason: "malformed" };
  }
  if (!payload.userId || !payload.nonce || typeof payload.exp !== "number") return { ok: false, reason: "malformed" };
  if (payload.exp <= now.getTime()) return { ok: false, reason: "expired" };
  return { ok: true, payload };
}

export function assessStoredGuardianToken(
  row: { expiresAt: Date; usedAt: Date | null; purpose: GuardianPurpose; userId: string } | null,
  payload: Pick<GuardianPayload, "purpose" | "userId" | "exp"> | null,
  now: Date,
): "missing" | "used" | "expired" | "mismatch" | "ok" {
  if (!row || !payload) return "missing";
  if (row.usedAt) return "used";
  if (row.expiresAt.getTime() <= now.getTime() || payload.exp <= now.getTime()) return "expired";
  if (row.purpose !== payload.purpose || row.userId !== payload.userId) return "mismatch";
  return "ok";
}

export function requestClientIp(forwardedFor: string | null | undefined): string {
  const first = (forwardedFor ?? "").split(",")[0]?.trim() ?? "";
  if (!first || first.length > 80) return "unknown";
  return first;
}

export function guardianConsentLetter(input: {
  nickname: string;
  acceptUrl: string;
  deleteUrl: string;
  termsVersion?: string;
  band: "13-15" | "16-17";
}): { subject: string; text: string } {
  const version = input.termsVersion ?? TERMS_VERSION;
  const bandLine =
    input.band === "13-15"
      ? "They are 13, 14, or 15."
      : "They are 16 or 17.";
  return {
    subject: "A guardian's acceptance is needed for a GSR account",
    text: [
      `${input.nickname} asked to join Global Surf Rankings.`,
      bandLine,
      "The account stays private until you accept. Their public name is a nickname.",
      "",
      `Accept the Terms of Use (version ${version}) for them:`,
      input.acceptUrl,
      "",
      "This accept link expires in 7 days and works once.",
      "",
      "To delete their account, open this link. Deletion removes the account and keeps the consent record:",
      input.deleteUrl,
      "",
      "This delete link expires in 365 days and works once.",
      "",
      "GSR",
    ].join("\n"),
  };
}

/** Proof stored on GuardianConsent. These fields stay after the user row is gone. */
export type ConsentProof = {
  guardianEmail: string;
  termsVersion: string;
  acceptedAt: string;
  ipAddress: string;
  userAgent: string;
  subjectEmailHash: string;
  signupBand: string;
};

export function consentProof(input: ConsentProof): ConsentProof {
  return { ...input };
}
