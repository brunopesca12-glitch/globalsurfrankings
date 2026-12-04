import type { Locale } from "@/lib/locale-path";

export type AgreementPiece =
  | { kind: "text"; text: string }
  | { kind: "link"; text: string; href: string };

const DOCUMENTS: Record<Locale, { name: string; href: string }[]> = {
  en: [
    { name: "Terms of Use", href: "/terms" },
    { name: "Privacy Policy", href: "/privacy" },
    { name: "competition rules", href: "/rules" },
  ],
  pt: [
    { name: "Termos de uso", href: "/pt/terms" },
    { name: "Política de privacidade", href: "/pt/privacy" },
    { name: "regras da competição", href: "/pt/rules" },
  ],
};

/** Splits a signup sentence so only the document name is a link. The words stay the same. */
export function agreementPieces(sentence: string, locale: Locale): AgreementPiece[] {
  const found = DOCUMENTS[locale]
    .map((doc) => ({ ...doc, index: sentence.indexOf(doc.name) }))
    .filter((doc) => doc.index >= 0)
    .sort((a, b) => a.index - b.index);
  const pieces: AgreementPiece[] = [];
  let cursor = 0;
  for (const doc of found) {
    if (doc.index < cursor) continue;
    if (doc.index > cursor) pieces.push({ kind: "text", text: sentence.slice(cursor, doc.index) });
    pieces.push({ kind: "link", text: doc.name, href: doc.href });
    cursor = doc.index + doc.name.length;
  }
  if (cursor < sentence.length) pieces.push({ kind: "text", text: sentence.slice(cursor) });
  return pieces;
}
