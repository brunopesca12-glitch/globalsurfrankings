export const MISSING_DATE_ETHICS_NOTE =
  "No capture date in file metadata — athlete attested current season";

export const PRIOR_PUBLICATION_ETHICS_NOTE =
  "A report says this wave may already have been published. The wave stays in judging while the desk reviews.";

export function ethicsNotice(locale: "en" | "pt"): { title: string; body: string } {
  if (locale === "pt") {
    return {
      title: "Aviso sobre esta onda",
      body: "Há um alerta ético nesta onda (data de captura ausente, com a declaração de temporada corrente, ou denúncia de publicação anterior). A onda segue no julgamento.",
    };
  }
  return {
    title: "Notice about this wave",
    body: "This wave has an ethics alert (missing capture date, with the current-season attestation, or a report that it was already published). The wave stays in judging.",
  };
}

export function ethicsEmail(locale: "en" | "pt", waveLabel: string): { subject: string; text: string } {
  if (locale === "pt") {
    return {
      subject: "Aviso sobre uma onda inscrita na GSR",
      text: [
        `Há um alerta ético na sua onda (${waveLabel}).`,
        "",
        "A onda segue inscrita, no julgamento e no envelope.",
        "Abra Minhas ondas para ver o aviso.",
      ].join("\n"),
    };
  }
  return {
    subject: "Notice about a wave entered in GSR",
    text: [
      `There is an ethics alert on your wave (${waveLabel}).`,
      "",
      "The wave stays entered, in judging, and on the envelope path.",
      "Open My Waves to see the notice.",
    ].join("\n"),
  };
}
