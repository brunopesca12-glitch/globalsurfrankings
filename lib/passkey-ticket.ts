import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";
import { isUserCurrentlyBanned } from "@/lib/ban";

export const PASSKEY_TICKET_TTL_MS = 60_000;

export function hashPasskeyTicket(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Issue a single-use ticket after the passkey assertion has already been verified. */
export async function issuePasskeyLoginTicket(userId: string, now = new Date()): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await prisma.passkeyLoginTicket.create({
    data: {
      userId,
      tokenHash: hashPasskeyTicket(token),
      expiresAt: new Date(now.getTime() + PASSKEY_TICKET_TTL_MS),
    },
  });
  return token;
}

/**
 * Consume a ticket and return the user. A bare user id, a missing ticket, an expired ticket,
 * or a ticket that was already used returns null and never opens a session.
 */
export async function consumePasskeyLoginTicket(
  credentials: { ticket?: unknown; userId?: unknown } | undefined,
  now = new Date(),
): Promise<{ id: string; email: string; name: string; role: "ADMIN" | "ATHLETE" } | null> {
  const ticket = String(credentials?.ticket ?? "").trim();
  if (!ticket) return null;
  const tokenHash = hashPasskeyTicket(ticket);
  const row = await prisma.passkeyLoginTicket.findUnique({
    where: { tokenHash },
    include: {
      user: { select: { id: true, email: true, name: true, role: true, bannedAt: true, bannedUntil: true } },
    },
  });
  if (!row || row.usedAt || row.expiresAt.getTime() <= now.getTime()) return null;
  const claimed = await prisma.passkeyLoginTicket.updateMany({
    where: { id: row.id, usedAt: null, expiresAt: { gt: now } },
    data: { usedAt: now },
  });
  if (claimed.count !== 1) return null;
  if (!row.user || isUserCurrentlyBanned(row.user)) return null;
  return {
    id: row.user.id,
    email: row.user.email,
    name: row.user.name,
    role: row.user.role === "ADMIN" ? "ADMIN" : "ATHLETE",
  };
}
