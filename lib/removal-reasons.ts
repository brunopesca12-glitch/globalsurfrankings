export const REMOVAL_REASONS = [
  { id: "wave-fraud", en: "Wave fraud", pt: "Fraude de onda" },
  { id: "third-party", en: "Third-party wave", pt: "Onda de terceiro" },
  { id: "underage", en: "Underage", pt: "Menor de idade" },
  { id: "multiple-account", en: "Multiple account", pt: "Conta múltipla" },
  { id: "other", en: "Other", pt: "Outro" },
] as const;

export type RemovalReasonId = (typeof REMOVAL_REASONS)[number]["id"];

/** Short text required when the reason is Other. */
export const OTHER_DETAIL_MAX = 200;

export type RemovalRequest = {
  id: RemovalReasonId;
  /** English label stored on the log. */
  label: string;
  detail: string;
};

/**
 * Fraud and multiple accounts wait for the existing defense window.
 * Underage and a third-party wave are taken off the board now.
 * Other waits for defense, and it requires a short text.
 */
export function removalRite(id: RemovalReasonId): "defense" | "takedown" {
  if (id === "underage" || id === "third-party") return "takedown";
  return "defense";
}

/** Null when the id is unknown, or when Other is missing its short text or is longer than 200 characters. */
export function parseRemovalRequest(id: string, detail: string): RemovalRequest | null {
  const row = REMOVAL_REASONS.find((reason) => reason.id === id);
  if (!row) return null;
  const text = detail.trim();
  if (row.id === "other") {
    if (text.length < 1 || text.length > OTHER_DETAIL_MAX) return null;
    return { id: row.id, label: row.en, detail: text };
  }
  return { id: row.id, label: row.en, detail: "" };
}
