import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";

/** Short window: the owner enrolls immediately after the token is issued. */
export const ADMIN_FIRST_PASSKEY_TTL_MS = 15 * 60 * 1000;

const PRODUCTION_HOSTS = new Set([
  "gsr.surf",
  "www.gsr.surf",
  "globalsurfrankings.com",
  "www.globalsurfrankings.com",
]);

const ENROLLMENT_HOSTS = new Set(["staging.gsr.surf", "localhost", "127.0.0.1"]);

export function hashAdminFirstPasskeyToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function enrollmentHostname(host: string | null | undefined): string {
  return (host ?? "").split(",")[0]?.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "") ?? "";
}

/**
 * Staging bootstrap only. Production deployments and production hosts refuse,
 * even if a leftover token row exists. Preview hosts other than staging.gsr.surf
 * also refuse so a passkey is not bound to the wrong RP ID.
 */
export function adminFirstPasskeyEnrollmentAllowed(input: {
  vercelEnv?: string | null;
  host?: string | null;
}): boolean {
  if ((input.vercelEnv ?? "").trim().toLowerCase() === "production") return false;
  const hostname = enrollmentHostname(input.host);
  if (!hostname || PRODUCTION_HOSTS.has(hostname)) return false;
  return ENROLLMENT_HOSTS.has(hostname);
}

export function normalizeAdminEmail(email: string): string {
  return email.trim().toLowerCase();
}

type EnrollmentUser = {
  id: string;
  email: string;
  role: string;
  passkeys: { id: string }[];
};

type OpenEnrollment = {
  id: string;
  userId: string;
  email: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  user: EnrollmentUser;
};

function enrollmentOpen(row: OpenEnrollment | null, now: Date): row is OpenEnrollment {
  if (!row || row.usedAt || row.expiresAt.getTime() <= now.getTime()) return false;
  if (row.user.id !== row.userId) return false;
  if (normalizeAdminEmail(row.user.email) !== normalizeAdminEmail(row.email)) return false;
  if (row.user.role !== "ADMIN") return false;
  if (row.user.passkeys.length > 0) return false;
  return true;
}

const enrollmentInclude = {
  user: {
    select: {
      id: true,
      email: true,
      role: true,
      passkeys: { select: { id: true }, take: 1 },
    },
  },
} as const;

/** Issue a single-use token for one admin who still has zero passkeys. Returns the raw token once. */
export async function issueAdminFirstPasskeyEnrollment(
  email: string,
  now = new Date(),
): Promise<{ token: string; expiresAt: Date; userId: string; email: string }> {
  const normalized = normalizeAdminEmail(email);
  if (!normalized) throw new Error("Admin email is required.");
  const user = await prisma.user.findUnique({
    where: { email: normalized },
    select: {
      id: true,
      email: true,
      role: true,
      passkeys: { select: { id: true }, take: 1 },
    },
  });
  if (!user || user.role !== "ADMIN") throw new Error("Enrollment is only for an existing admin account.");
  if (user.passkeys.length > 0) throw new Error("This admin already has a passkey.");
  await prisma.adminFirstPasskeyEnrollment.updateMany({
    where: { userId: user.id, usedAt: null },
    data: { usedAt: now },
  });
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + ADMIN_FIRST_PASSKEY_TTL_MS);
  await prisma.adminFirstPasskeyEnrollment.create({
    data: {
      userId: user.id,
      email: normalizeAdminEmail(user.email),
      tokenHash: hashAdminFirstPasskeyToken(token),
      expiresAt,
    },
  });
  return { token, expiresAt, userId: user.id, email: normalizeAdminEmail(user.email) };
}

/** Validate a token without consuming it. Guessed, altered, expired, reused, or spent tokens return null. */
export async function peekAdminFirstPasskeyEnrollment(
  token: string,
  now = new Date(),
): Promise<{ enrollmentId: string; userId: string; email: string } | null> {
  const trimmed = token.trim();
  if (!trimmed) return null;
  const row = await prisma.adminFirstPasskeyEnrollment.findUnique({
    where: { tokenHash: hashAdminFirstPasskeyToken(trimmed) },
    include: enrollmentInclude,
  });
  if (!enrollmentOpen(row, now)) return null;
  return { enrollmentId: row.id, userId: row.userId, email: row.email };
}

/**
 * Attach the first passkey to the bound admin and consume the token.
 * Does not create a user, change a role, or open a session.
 */
export async function attachFirstAdminPasskey(input: {
  token: string;
  enrollmentId: string;
  credentialId: string;
  publicKey: Uint8Array;
  counter: number;
  now?: Date;
}): Promise<{ ok: true; userId: string } | { ok: false }> {
  const now = input.now ?? new Date();
  const trimmed = input.token.trim();
  if (!trimmed || !input.enrollmentId || !input.credentialId) return { ok: false };
  const tokenHash = hashAdminFirstPasskeyToken(trimmed);

  try {
    return await prisma.$transaction(async (tx) => {
      const row = await tx.adminFirstPasskeyEnrollment.findUnique({
        where: { tokenHash },
        include: enrollmentInclude,
      });
      if (!enrollmentOpen(row, now) || row.id !== input.enrollmentId) return { ok: false as const };

      const claimed = await tx.adminFirstPasskeyEnrollment.updateMany({
        where: { id: row.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) return { ok: false as const };

      const user = await tx.user.findUnique({
        where: { id: row.userId },
        select: {
          id: true,
          email: true,
          role: true,
          passkeys: { select: { id: true }, take: 1 },
        },
      });
      if (!user || user.role !== "ADMIN") return { ok: false as const };
      if (normalizeAdminEmail(user.email) !== normalizeAdminEmail(row.email)) return { ok: false as const };
      if (user.passkeys.length > 0) return { ok: false as const };

      const publicKey = new Uint8Array(input.publicKey.byteLength);
      publicKey.set(input.publicKey);
      await tx.passkeyCredential.create({
        data: {
          userId: user.id,
          credentialId: input.credentialId,
          publicKey,
          counter: input.counter,
        },
      });
      return { ok: true as const, userId: user.id };
    });
  } catch {
    return { ok: false };
  }
}
