import { saoPauloDateTime } from "@/lib/retention";

export const RESET_FROM = "GSR <no-reply@gsr.surf>";
export const VERDICT_FROM = RESET_FROM;

export type ResetMailResult = { sent: true } | { sent: false; reason: "not_configured" | "rejected" };

/** Sends one reset email through Resend. A missing key returns a result and does not throw. */
export async function sendResetEmail(input: {
  apiKey: string | undefined;
  to: string;
  resetUrl: string;
  fetchImpl?: typeof fetch;
}): Promise<ResetMailResult> {
  const apiKey = input.apiKey?.trim() ?? "";
  if (!apiKey) return { sent: false, reason: "not_configured" };
  try {
    const response = await (input.fetchImpl ?? fetch)("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: RESET_FROM,
        to: [input.to],
        subject: "Reset your GSR password",
        text: [
          "Reset your GSR password.",
          "",
          input.resetUrl,
          "",
          "This link expires in 60 minutes and works once.",
          "If you did not ask for this, you can ignore this email.",
        ].join("\n"),
      }),
    });
    if (!response.ok) return { sent: false, reason: "rejected" };
    return { sent: true };
  } catch {
    return { sent: false, reason: "rejected" };
  }
}

export async function sendPlainEmail(input: {
  apiKey: string | undefined;
  to: string;
  subject: string;
  text: string;
  fetchImpl?: typeof fetch;
}): Promise<ResetMailResult> {
  const apiKey = input.apiKey?.trim() ?? "";
  if (!apiKey) return { sent: false, reason: "not_configured" };
  try {
    const response = await (input.fetchImpl ?? fetch)("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: VERDICT_FROM,
        to: [input.to],
        subject: input.subject,
        text: input.text,
      }),
    });
    if (!response.ok) return { sent: false, reason: "rejected" };
    return { sent: true };
  } catch {
    return { sent: false, reason: "rejected" };
  }
}

/**
 * Defense-notice mail is off unless GSR_EMAIL_SCOPE lists the token defense-notice.
 * #30 (cursor/email-reset-only) sends only the password-reset email unless that
 * scope is exactly "all", and that value also enables this mail when the branches meet.
 * This branch does not rebase onto #30. An in-app notice is shown either way.
 */
export function defenseNoticeMailOpen(env: NodeJS.ProcessEnv = process.env): boolean {
  const raw = (env.GSR_EMAIL_SCOPE ?? "").trim();
  if (raw === "all") return true;
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .includes("defense-notice");
}

/** Notice for a defense window. The account is not described as suspended, and no committee is named. */
export async function sendDefenseWindowNotice(input: {
  apiKey: string | undefined;
  to: string;
  name: string;
  due: Date;
  locale?: "en" | "pt";
  kind?: "defense" | "takedown";
  defenseUrl?: string;
  fetchImpl?: typeof fetch;
}): Promise<ResetMailResult> {
  if (!defenseNoticeMailOpen()) return { sent: false, reason: "not_configured" };
  const link = input.defenseUrl?.trim() ?? "";
  const takedown = input.kind === "takedown";
  const pt = input.locale === "pt";
  const when = saoPauloDateTime(input.due, pt ? "pt" : "en");
  return sendPlainEmail({
    apiKey: input.apiKey,
    to: input.to,
    fetchImpl: input.fetchImpl,
    subject: takedown
      ? pt
        ? "Sua conta da GSR está suspensa"
        : "Your GSR account is suspended"
      : pt
        ? "Escreva uma defesa na sua conta da GSR"
        : "Write a defense on your GSR account",
    text: takedown
      ? [
          `${input.name},`,
          "",
          pt
            ? "Uma onda da sua conta saiu do quadro. Isto não é uma conclusão."
            : "A wave from your account was taken off the board. This is not a finding by a committee.",
          pt
            ? "Sua conta está suspensa. Você pode entrar e abrir a página da conta."
            : "Your account is suspended. You can sign in and open the account page.",
          ...(link ? [link] : []),
          pt ? "A conta e o vídeo são apagados em 15 dias." : "The account and its video are deleted within 15 days.",
          "",
          "GSR",
        ].join("\n")
      : [
          `${input.name},`,
          "",
          pt
            ? "Uma denúncia sobre uma onda da sua conta não é uma conclusão."
            : "A report on a wave from your account is not a finding.",
          pt
            ? "A onda permanece no quadro enquanto você escreve uma defesa."
            : "The wave stays on the board while you write a defense.",
          ...(link ? [link] : []),
          pt ? `O prazo da defesa termina ${when}.` : `The defense window closes ${when}.`,
          "",
          pt ? "Um ranking publicado não muda com esta revisão." : "A published ranking is not changed by this review.",
          "",
          "GSR",
        ].join("\n"),
  });
}

export async function sendConductNotice(input: {
  apiKey: string | undefined;
  to: string;
  name: string;
  due: Date;
  locale?: "en" | "pt";
  accountUrl?: string;
  fetchImpl?: typeof fetch;
}): Promise<ResetMailResult> {
  if (!defenseNoticeMailOpen()) return { sent: false, reason: "not_configured" };
  const pt = input.locale === "pt";
  const when = saoPauloDateTime(input.due, pt ? "pt" : "en");
  return sendPlainEmail({
    apiKey: input.apiKey,
    to: input.to,
    fetchImpl: input.fetchImpl,
    subject: pt
      ? "Sua conta da GSR está suspensa enquanto uma denúncia é analisada"
      : "Your GSR account is suspended while a report is reviewed",
    text: [
      `${input.name},`,
      "",
      pt
        ? "Uma denúncia diz que uma onda da sua conta já tinha sido vista. Uma denúncia não é uma conclusão."
        : "A report says a wave on your account was seen before. A report is not a finding.",
      pt
        ? "Sua conta está suspensa enquanto isso é analisado. Você pode entrar e escrever uma defesa."
        : "Your account is suspended while that is reviewed. You can sign in and write a defense.",
      input.accountUrl ?? "",
      pt ? `O prazo da defesa termina ${when}.` : `The defense window closes ${when}.`,
      "",
      pt ? "Um ranking publicado não muda com esta revisão." : "A published ranking is not changed by this review.",
      "",
      "GSR",
    ].join("\n"),
  });
}

/** The host for a notice link. A missing AUTH_URL is logged and the link is omitted. */
export function noticeOrigin(): string | null {
  const raw = process.env.AUTH_URL?.trim();
  if (!raw) {
    console.error("AUTH_URL is unset; the notice email is sent without a link.");
    return null;
  }
  return raw.replace(/\/$/, "");
}

/** Short note after a ban. The closed-list label and the São Paulo time only. */
export async function sendBanDecisionNotice(input: {
  apiKey: string | undefined;
  to: string;
  name: string;
  locale?: "en" | "pt";
  chargeLabel: string;
  decidedAt: Date;
  accountUrl: string;
  fetchImpl?: typeof fetch;
}): Promise<ResetMailResult> {
  if (!defenseNoticeMailOpen()) return { sent: false, reason: "not_configured" };
  const link = input.accountUrl.trim();
  const pt = input.locale === "pt";
  return sendPlainEmail({
    apiKey: input.apiKey,
    to: input.to,
    fetchImpl: input.fetchImpl,
    subject: pt ? "Uma decisão foi registrada na sua conta da GSR" : "A decision was recorded on your GSR account",
    text: [
      `${input.name},`,
      "",
      pt ? "Uma decisão encerrou esta conta." : "A decision closed this account.",
      ...(input.chargeLabel ? [pt ? `Motivo: ${input.chargeLabel}` : `Reason: ${input.chargeLabel}`] : []),
      pt ? `Decidida ${saoPauloDateTime(input.decidedAt, "pt")}.` : `Decided ${saoPauloDateTime(input.decidedAt)}.`,
      ...(link ? [link] : []),
      "",
      "GSR",
    ].join("\n"),
  });
}

export type VerdictLetter = { subject: string; text: string };

export function verdictLetter(input: {
  name: string;
  lines: readonly { place: number; title: string }[];
  revealUrl: string;
}): VerdictLetter {
  const body = input.lines.map((line) => `${line.place}. ${line.title}`).join("\n");
  return {
    subject: "Monday's verdict is in",
    text: [
      `${input.name}, Monday's verdict is in.`,
      "The boards drop at 12:00 São Paulo time.",
      "",
      body,
      "",
      `See the drop: ${input.revealUrl}`,
      "",
      "GSR",
    ].join("\n"),
  };
}

/** Sends one Monday verdict email. A missing key returns a result and does not throw. */
export async function sendVerdictEmail(input: {
  apiKey: string | undefined;
  to: string;
  letter: VerdictLetter;
  fetchImpl?: typeof fetch;
}): Promise<ResetMailResult> {
  const apiKey = input.apiKey?.trim() ?? "";
  if (!apiKey) return { sent: false, reason: "not_configured" };
  try {
    const response = await (input.fetchImpl ?? fetch)("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: VERDICT_FROM,
        to: [input.to],
        subject: input.letter.subject,
        text: input.letter.text,
      }),
    });
    if (!response.ok) return { sent: false, reason: "rejected" };
    return { sent: true };
  } catch {
    return { sent: false, reason: "rejected" };
  }
}
