import { readFileSync } from "node:fs";
import path from "node:path";
import { renderConstitution } from "@/lib/constitution-markdown";

/**
 * The official Season 1 Constitution, read from the committed file.
 * Syntax is rendered; the words are not rewritten. There is no Portuguese revision.
 */
const OFFICIAL_CONSTITUTION_FILE = "content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md";

export function officialConstitutionText(): string {
  return readFileSync(path.join(process.cwd(), OFFICIAL_CONSTITUTION_FILE), "utf8");
}

/** Placed on /pt/rules only, immediately before the English document. */
export const OFFICIAL_ENGLISH_NOTICE = "Official text in English.";

export function OfficialConstitution({ notice = false }: { notice?: boolean }) {
  const document = (
    <div data-testid="official-constitution-body">{renderConstitution(officialConstitutionText())}</div>
  );
  if (notice) {
    return (
      <section data-testid="official-constitution" className="mt-12 border-t border-line pt-10"><p className="leading-relaxed text-ink/80">{OFFICIAL_ENGLISH_NOTICE}</p>{document}</section>
    );
  }
  return (
    <section data-testid="official-constitution" className="mt-12 border-t border-line pt-10">{document}</section>
  );
}
