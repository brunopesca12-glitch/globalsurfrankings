export const REMOVAL_REASONS = [
  { id: "wave-fraud", en: "Wave fraud", pt: "Fraude de onda" },
  { id: "third-party", en: "Third-party wave", pt: "Onda de terceiro" },
  { id: "underage", en: "Underage", pt: "Menor de idade" },
  { id: "multiple-account", en: "Multiple account", pt: "Conta múltipla" },
  { id: "other", en: "Other", pt: "Outro" },
] as const;

export type RemovalReasonId = (typeof REMOVAL_REASONS)[number]["id"];

/** The short English label stored on the desk log. Null when the id is not in the list. */
export function removalReasonText(id: string): string | null {
  const row = REMOVAL_REASONS.find((reason) => reason.id === id);
  return row ? row.en : null;
}
