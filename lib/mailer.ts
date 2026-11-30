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

/** Notice for a defense window. The account is not described as suspended, and no committee is named. */
export async function sendDefenseWindowNotice(input: {
  apiKey: string | undefined;
  to: string;
  name: string;
  due: Date;
  fetchImpl?: typeof fetch;
}): Promise<ResetMailResult> {
  return sendPlainEmail({
    apiKey: input.apiKey,
    to: input.to,
    fetchImpl: input.fetchImpl,
    subject: "Write a defense on your GSR account",
    text: [
      `${input.name},`,
      "",
      "A report on a wave from your account is not a finding.",
      "The wave stays on the board while you write a defense. Sign in and open the defense page.",
      `The defense window closes ${input.due.toISOString().slice(0, 10)}.`,
      "",
      "A published ranking is not changed by this review.",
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
  fetchImpl?: typeof fetch;
}): Promise<ResetMailResult> {
  return sendPlainEmail({
    apiKey: input.apiKey,
    to: input.to,
    fetchImpl: input.fetchImpl,
    subject: "Your GSR account is suspended while a report is reviewed",
    text: [
      `${input.name},`,
      "",
      "A report says a wave on your account was seen before. A report is not a finding.",
      "Your account is suspended while that is reviewed. You can sign in and write a defense.",
      `The defense window closes ${input.due.toISOString().slice(0, 10)}.`,
      "",
      "A published ranking is not changed by this review.",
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
