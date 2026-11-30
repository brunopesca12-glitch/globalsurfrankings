export type MailAttempt = { sent: true } | { sent: false; reason: string };

/** A failed or unconfigured send is stored. Signup does not depend on the mail provider. */
export function emailDeliveryPlan(attempt: MailAttempt): "sent" | "outbox" {
  return attempt.sent ? "sent" : "outbox";
}
