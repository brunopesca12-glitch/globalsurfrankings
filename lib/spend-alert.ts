import { prisma } from "@/lib/db";

const DAILY_UPLOAD_ALERT = 200;
const DAILY_PASSKEY_ALERT = 400;

/** Raise a spend alert when uploads or passkey attempts jump. Never logs a secret. */
export async function alertIfSpendHigh(now = new Date()): Promise<{ uploads: number; passkeys: number; alerted: boolean }> {
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const uploads = prisma.ipHit?.count
    ? await prisma.ipHit.count({ where: { action: "upload", createdAt: { gte: since } } })
    : 0;
  const passkeys = prisma.ipHit?.count
    ? await prisma.ipHit.count({ where: { action: "passkey", createdAt: { gte: since } } })
    : 0;
  const alerted = uploads >= DAILY_UPLOAD_ALERT || passkeys >= DAILY_PASSKEY_ALERT;
  if (alerted) {
    console.warn(`Spend alert: uploads=${uploads} passkeys=${passkeys} in the last day.`);
  }
  return { uploads, passkeys, alerted };
}
