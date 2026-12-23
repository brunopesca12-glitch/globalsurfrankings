// 18+ modalities (not imported from catalogue: catalogue -> category would be a cycle).
const ADULT_ONLY_SLUGS = new Set(["step-off-tube", "big-wave-paddle-in", "big-wave-tow-in"]);

/**
 * Season One divisions per modality, men and women (items 9, 9b and 9c).
 * PACOTE_DEV_PENDENTE.md line 453: "Season 1 com 6 divisões por modalidade: Open men, Open women,
 * Masters 40+ men, Masters 40+ women, 50+ men, 50+ women."
 * Line 454: "Incluir também 60+ masculino e 60+ feminino na Season 1".
 * Line 463: "Season 1 ganha sub-18 e sub-15, masculino e feminino".
 */
export const CATEGORY_CODES = ["OPEN", "MASTERS_40", "MASTERS_50", "MASTERS_60", "U18", "U15"] as const;
export type CategoryCode = (typeof CATEGORY_CODES)[number];

/** Account floor (Constitution Art. 7 §1). Sub-15 covers 13-14 and sub-18 covers 13-17 (line 463). */
/** No account floor. Sub-15 is for athletes under 15, including under 13. */
export const ACCOUNT_FLOOR_AGE = 0;

/**
 * Labels for every code the database enum holds. JUNIOR is retired; it stays in the enum
 * only so older rows keep reading. MASTERS_50 is a Season One division again (item 9).
 */
export const CATEGORY_LABEL: Record<string, string> = {
  OPEN: "Open",
  MASTERS_40: "Masters 40+",
  MASTERS_50: "50+",
  MASTERS_60: "60+",
  U18: "Sub-18",
  U15: "Sub-15",
  JUNIOR: "Junior (retired)",
};

/** Portuguese labels. The site already uses "Open", "Masters 40+" and "sub-18"/"sub-15" as written in the package. */
export const CATEGORY_LABEL_PT: Record<string, string> = {
  ...CATEGORY_LABEL,
  U18: "sub-18",
  U15: "sub-15",
};

export function categoryLabel(category: string, locale: "en" | "pt" = "en"): string {
  return (locale === "pt" ? CATEGORY_LABEL_PT : CATEGORY_LABEL)[category] ?? category;
}

/** Leaderboard division menu only. Other screens keep the short 50+ / 60+ labels. */
export function leaderboardDivisionLabel(category: string, locale: "en" | "pt" = "en"): string {
  if (category === "MASTERS_50") return "Grandmasters 50+";
  if (category === "MASTERS_60") return "Kahuna 60+";
  return categoryLabel(category, locale);
}

/** "Open men", "Masters 40+ women", "sub-18 men" (wording of items 8 and 9). */
export function divisionLabel(category: string, sex: string, locale: "en" | "pt" = "en"): string {
  const band = categoryLabel(category, locale);
  if (locale === "pt") return `${band} ${sex === "W" ? "feminino" : "masculino"}`;
  return `${band} ${sex === "W" ? "women" : "men"}`;
}

export function ageOn(birthDate: Date, asOf: Date): number {
  let age = asOf.getUTCFullYear() - birthDate.getUTCFullYear();
  const month = asOf.getUTCMonth() - birthDate.getUTCMonth();
  if (month < 0 || (month === 0 && asOf.getUTCDate() < birthDate.getUTCDate())) {
    age -= 1;
  }
  return age;
}

/**
 * True when an athlete of this age (age on the wave date, line 453) may race this division.
 * Line 453: "Faixas por idade MÍNIMA, sem teto: Open é para todos; 40+ aceita qualquer um com 40 ou
 * mais (inclusive quem tem 50+); 50+ só com 50 ou mais." Line 454: "60+ só com 60 ou mais".
 * Line 463: "Sub-18 = abaixo de 18. Sub-15 = abaixo de 15. O piso de conta continua 13".
 */
export function divisionAllowsAge(category: string, age: number): boolean {
  if (!Number.isInteger(age)) throw new Error("age must be an integer");
  switch (category) {
    case "OPEN":
      return true;
    case "MASTERS_40":
      return age >= 40;
    case "MASTERS_50":
      return age >= 50;
    case "MASTERS_60":
      return age >= 60;
    case "U18":
      return age >= ACCOUNT_FLOOR_AGE && age < 18;
    case "U15":
      return age >= ACCOUNT_FLOOR_AGE && age < 15;
    default:
      return false;
  }
}

/** Sub-18 and sub-15 do not exist for the big wave modality, which is 18+ only (Art. 7 §3, line 463). */
export function divisionsForModality(themeSlug: string | null | undefined): CategoryCode[] {
  const adultOnly = ADULT_ONLY_SLUGS.has((themeSlug ?? "").trim().toLowerCase());
  return CATEGORY_CODES.filter((code) => !(adultOnly && (code === "U18" || code === "U15")));
}

/** Every division this athlete may choose for this modality, in list order. Open is always there. */
export function eligibleDivisions(age: number, themeSlug?: string | null): CategoryCode[] {
  if (age < ACCOUNT_FLOOR_AGE) return [];
  return divisionsForModality(themeSlug).filter((code) => divisionAllowsAge(code, age));
}

/**
 * Induction: the pre-selected first option is the easiest division.
 * Line 453: "a primeira opção (pré-selecionada) é a divisão de maior idade mínima que o atleta
 * alcança (ex.: 52 anos → 50+; 45 → 40+; abaixo de 40 → Open)". Line 454 extends it to 60+.
 * Line 463 (Kai's assumption, flagged as a gap): "para as divisões de teto, a primeira opção é a de
 * menor teto que o atleta ainda alcança (14 anos → sub-15; 16 anos → sub-18), mantendo Open como escolha."
 */
export function inducedDivision(age: number, themeSlug?: string | null): CategoryCode {
  if (!Number.isInteger(age)) throw new Error("age must be an integer");
  if (age >= 60) return "MASTERS_60";
  if (age >= 50) return "MASTERS_50";
  if (age >= 40) return "MASTERS_40";
  if (age < 18 && age >= ACCOUNT_FLOOR_AGE && divisionsForModality(themeSlug).includes("U18")) {
    return age < 15 ? "U15" : "U18";
  }
  return "OPEN";
}

/**
 * The division a submission goes to. A missing choice takes the induced division. A choice the
 * athlete's age or the modality does not allow is refused (null).
 */
export function chosenDivision(raw: unknown, age: number, themeSlug?: string | null): CategoryCode | null {
  const text = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  if (text === "") return inducedDivision(age, themeSlug);
  const allowed = eligibleDivisions(age, themeSlug);
  return (allowed as readonly string[]).includes(text) ? (text as CategoryCode) : null;
}

/**
 * The division shown for a profile when no wave was chosen: the induced division on `asOf`.
 * Before items 9/9c this returned OPEN or MASTERS_40 only.
 */
export function categoryForAge(age: number): CategoryCode {
  return inducedDivision(age);
}

export function categoryFor(birthDate: Date, asOf: Date): CategoryCode {
  return categoryForAge(ageOn(birthDate, asOf));
}

export function parseDateOnly(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  if (date.toISOString().slice(0, 10) !== value) return null;
  return date;
}

export function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}
