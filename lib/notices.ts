/** Shown after a privacy request is saved. It does not say a confirmation email went out. */
export const PRIVACY_REQUEST_FILED = "Request filed.";

export const PRIVACY_FILING_SUBJECT_EN = "GSR received your privacy request";
export const PRIVACY_FILING_SUBJECT_PT = "A GSR recebeu seu pedido de privacidade";
export const PRIVACY_DELETION_FILED_EN = "We received your deletion request. We delete within 15 days.";
export const PRIVACY_DELETION_FILED_PT = "Recebemos seu pedido de exclusão. Apagamos em até 15 dias.";
/** Desk message when erasure did not finish. The request stays open. */
export const PRIVACY_ERASE_FAILED = "The account was not deleted. The request is still open.";

/** Filing receipt. A deletion is a request, not a completed erasure. */
export function privacyFilingCopy(
  locale: "en" | "pt",
  kind: "ACCESS" | "CORRECTION" | "DELETION",
): { subject: string; lines: string[] } {
  const subject = locale === "pt" ? PRIVACY_FILING_SUBJECT_PT : PRIVACY_FILING_SUBJECT_EN;
  if (kind === "DELETION") {
    return { subject, lines: [locale === "pt" ? PRIVACY_DELETION_FILED_PT : PRIVACY_DELETION_FILED_EN] };
  }
  if (locale === "pt") {
    const what = kind === "ACCESS" ? "acesso" : "correção";
    return {
      subject,
      lines: [
        `Recebemos seu pedido de ${what}.`,
        "Vamos processá-lo. Este e-mail confirma que ele foi registrado.",
      ],
    };
  }
  const what = kind === "ACCESS" ? "access" : "correction";
  return {
    subject,
    lines: [`We received your ${what} request.`, "We will process it. This email confirms it was filed."],
  };
}

/** Desk confirmation after a suspension. It does not say a notice email went out. */
export const SUSPENDED_NOTICE = "Account suspended. The ranking stands.";
