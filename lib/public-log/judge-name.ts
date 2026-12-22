import { createHash, createHmac } from "node:crypto";
import { ageBand, saoPauloToday } from "@/lib/age";

/**
 * The name a judge is opened under (ORDEM 12/12 nº 2, Kai 12/12 16:38 item 5): the public profile identifier
 * (athlete slug) when the account has one, otherwise the account's display name. Never empty, never null.
 * A judge under 18 is not opened under this name. See `publicJudgeLabel`.
 */
export function judgePublicName(input: { slug: string | null; name: string }): string {
  const slug = input.slug?.trim();
  if (slug) return slug;
  const name = input.name.trim();
  return name || "Judge";
}

/**
 * Under 18 on `on` (São Paulo calendar), using the same age bands as the rest of the site.
 * When the birth date is missing or not a real past date, a signup that was opened as a minor stays hidden.
 * An adult birth date is shown by name even if the account was opened under 18.
 */
export function judgeIsUnder18(input: { birthDate: Date | string | null; signedUpMinor: boolean; on?: Date }): boolean {
  const birth = input.birthDate instanceof Date ? input.birthDate : input.birthDate ? new Date(input.birthDate) : null;
  if (birth && !Number.isNaN(birth.getTime())) {
    const iso = birth.toISOString().slice(0, 10);
    // 1970-01-01 is the stored placeholder after a date of birth is encrypted. It is not an adult birth date.
    if (iso !== "1970-01-01") {
      const band = ageBand(iso, saoPauloToday(input.on));
      if (band != null) return band !== "18+";
    }
  }
  return input.signedUpMinor;
}

/**
 * Stable public code for one judge under 18. The same account always gets the same code, on every wave.
 * The code is an HMAC of the account id when the server secret is set, and a SHA-256 of a domain-separated
 * id when it is not. Either way the code is hex only: it contains no name, slug, account id or email,
 * and a reader cannot turn it back into the person.
 */
export function minorJudgeCode(userId: string, secret: string): string {
  const material = `gsr-minor-judge\n${userId}`;
  const digest = secret
    ? createHmac("sha256", secret).update(material).digest("hex")
    : createHash("sha256").update(material).digest("hex");
  return `J-${digest.slice(0, 16).toUpperCase()}`;
}

/** Name for an adult. Stable non-identifying code for a judge under 18. */
export function publicJudgeLabel(input: {
  userId: string;
  slug: string | null;
  name: string;
  birthDate: Date | string | null;
  signedUpMinor: boolean;
  on?: Date;
  secret: string;
}): string {
  if (judgeIsUnder18(input)) return minorJudgeCode(input.userId, input.secret);
  return judgePublicName({ slug: input.slug, name: input.name });
}
