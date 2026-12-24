import { prisma } from "@/lib/db";
import { requestClientIp } from "@/lib/guardian";

export const IP_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

const LIMITS: Record<string, { windowMs: number; max: number }> = {
  "sign-in": { windowMs: 15 * 60 * 1000, max: 30 },
  "passkey": { windowMs: 15 * 60 * 1000, max: 30 },
  "admin-first-passkey": { windowMs: 15 * 60 * 1000, max: 20 },
  "first-access": { windowMs: 15 * 60 * 1000, max: 20 },
  upload: { windowMs: 60 * 60 * 1000, max: 20 },
};

export function clientIpFromHeaders(headers: Headers): string {
  return requestClientIp(headers.get("x-forwarded-for") ?? headers.get("x-real-ip"));
}

/** Record an attempt and refuse when the same IP has already used this action too often. */
export async function takeRateLimit(action: string, ip: string, now = new Date()): Promise<{ ok: true } | { ok: false }> {
  const limit = LIMITS[action] ?? { windowMs: 15 * 60 * 1000, max: 40 };
  const since = new Date(now.getTime() - limit.windowMs);
  try {
    if (!prisma.ipHit?.count || !prisma.ipHit?.create) return { ok: true };
    const used = await prisma.ipHit.count({
      where: { ip, action, createdAt: { gte: since } },
    });
    await prisma.ipHit.create({ data: { ip, action } });
    if (used >= limit.max) return { ok: false };
    return { ok: true };
  } catch {
    return { ok: true };
  }
}

/** Delete IP records older than 30 days. Sessions do not depend on these rows. */
export async function purgeExpiredIpHits(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - IP_RETENTION_MS);
  if (!prisma.ipHit?.deleteMany) return 0;
  const gone = await prisma.ipHit.deleteMany({ where: { createdAt: { lt: cutoff } } });
  const consents = prisma.guardianConsent?.updateMany
    ? await prisma.guardianConsent.updateMany({
        where: { acceptedAt: { lt: cutoff }, ipAddress: { not: "" } },
        data: { ipAddress: "" },
      })
    : { count: 0 };
  return gone.count + consents.count;
}
