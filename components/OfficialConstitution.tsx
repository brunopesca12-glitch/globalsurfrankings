import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * The official Season 1 Constitution, read from the committed file and shown unchanged.
 * There is no Portuguese revision: /pt/rules shows this same English text.
 */
const OFFICIAL_CONSTITUTION_FILE = "content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md";

export function officialConstitutionText(): string {
  return readFileSync(path.join(process.cwd(), OFFICIAL_CONSTITUTION_FILE), "utf8");
}

/** Placed on /pt/rules only, immediately before the English document. */
export const OFFICIAL_ENGLISH_NOTICE = "Official text in English.";

const PRE_CLASS =
  "whitespace-pre-wrap break-words font-sans text-base font-normal normal-case leading-relaxed text-ink/80";

export function OfficialConstitution({ notice = false }: { notice?: boolean }) {
  const prose = (
    <pre className={notice ? `${PRE_CLASS} mt-4` : PRE_CLASS}>{officialConstitutionText()}</pre>
  );
  // Children sit flush against each other so the rendered text is the file, and on /pt/rules the
  // English notice is the only characters before it.
  if (notice) {
    return (
      <section data-testid="official-constitution" className="mt-12 border-t border-line pt-10"><p className="leading-relaxed text-ink/80">{OFFICIAL_ENGLISH_NOTICE}</p>{prose}</section>
    );
  }
  return (
    <section data-testid="official-constitution" className="mt-12 border-t border-line pt-10">{prose}</section>
  );
}
