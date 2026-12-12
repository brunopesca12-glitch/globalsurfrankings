import type { PrismaClient } from "@prisma/client";

/**
 * Pacote nº 4 instr. 9: the founder is told only about (a) a stamp that failed, (b) sealing late beyond a
 * limit, (c) a divergence in the daily check, (d) the stamp wallet below the cost of 20 stamps. Nothing else
 * alerts. Each failure has a key; the unique key makes it one alert, however many times the check runs.
 */
export const ALERT_EMAIL_ENV = "GSR_LOG_ALERT_EMAIL";
export type AlertKind = "anchor_failed" | "seal_late" | "check_diverged" | "balance_low";

export type AlertSender = (message: { subject: string; text: string }) => Promise<boolean>;

const SUBJECT: Record<AlertKind, string> = {
  anchor_failed: "GSR log: the weekly stamp failed",
  seal_late: "GSR log: sealing is late",
  check_diverged: "GSR log: the daily check diverged",
  balance_low: "GSR log: stamp wallet balance is low",
};

/** Resend, straight to the one alert address. Fixed texts only: no env value, no key, no RPC message. */
export function alertSenderFromEnv(env: NodeJS.ProcessEnv = process.env, fetchImpl: typeof fetch = fetch): AlertSender | null {
  const to = env[ALERT_EMAIL_ENV]?.trim();
  const apiKey = env.RESEND_API_KEY?.trim();
  if (!to || !apiKey) return null;
  return async ({ subject, text }) => {
    try {
      const response = await fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: "GSR <no-reply@gsr.surf>", to: [to], subject, text }),
      });
      return response.ok;
    } catch {
      return false;
    }
  };
}

type Db = Pick<PrismaClient, "$queryRaw" | "$executeRaw">;

export async function raiseAlert(
  db: Db,
  sender: AlertSender | null,
  alert: { kind: AlertKind; key: string; detail: string },
): Promise<{ raised: boolean; sent: boolean }> {
  const key = `${alert.kind}:${alert.key}`;
  const inserted = await db.$queryRaw<{ id: bigint }[]>`
    INSERT INTO "PublicLogAlert" ("key", "kind", "detail", "sent") VALUES (${key}, ${alert.kind}, ${alert.detail}, false)
    ON CONFLICT ("key") DO NOTHING RETURNING "id"`;
  if (inserted.length === 0) return { raised: false, sent: false };
  const sent = sender ? await sender({ subject: SUBJECT[alert.kind], text: `${alert.detail}\n\n${key}` }) : false;
  if (sent) await db.$executeRaw`UPDATE "PublicLogAlert" SET "sent" = true WHERE "id" = ${inserted[0]!.id}`;
  return { raised: true, sent };
}
