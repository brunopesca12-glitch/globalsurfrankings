/**
 * One slot per page. Leave the string empty until Compliance sends the final text.
 * Do not put legal wording here.
 */
export const LEGAL_SLOTS = {
  constitution: "",
  regulamento: "",
  documentos: "",
} as const;

export type LegalSlotId = keyof typeof LEGAL_SLOTS;
