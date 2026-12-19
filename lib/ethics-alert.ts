export const MISSING_DATE_ETHICS_NOTE =
  "The file had no capture date. The desk will check that it belongs to this season.";

export const PRIOR_PUBLICATION_ETHICS_NOTE =
  "A report says this wave may already have been published. The wave stays in judging while the desk reviews.";

export function ethicsNotice(locale: "en" | "pt"): { title: string; body: string } {
  if (locale === "pt") {
    return {
      title: "Aviso sobre esta onda",
      body: "Há um alerta ético nesta onda (data de captura ausente ou denúncia de publicação anterior). A onda segue no julgamento. A mesa vai revisar antes do fechamento de segunda.",
    };
  }
  return {
    title: "Notice about this wave",
    body: "This wave has an ethics alert (missing capture date, or a report that it was already published). The wave stays in judging. The desk will review it before Monday close.",
  };
}

export function ethicsEmail(locale: "en" | "pt", waveLabel: string): { subject: string; text: string } {
  if (locale === "pt") {
    return {
      subject: "Aviso sobre uma onda inscrita na GSR",
      text: [
        `Há um alerta ético na sua onda (${waveLabel}).`,
        "",
        "A onda segue inscrita, no julgamento e no envelope. A mesa vai revisar o alerta.",
        "Abra Minhas ondas para ver o aviso.",
      ].join("\n"),
    };
  }
  return {
    subject: "Notice about a wave entered in GSR",
    text: [
      `There is an ethics alert on your wave (${waveLabel}).`,
      "",
      "The wave stays entered, in judging, and on the envelope path. The desk will review the alert.",
      "Open My Waves to see the notice.",
    ].join("\n"),
  };
}
