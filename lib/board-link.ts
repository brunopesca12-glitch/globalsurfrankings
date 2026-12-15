import type { CategoryCode, Sex } from "@prisma/client";
import { CATEGORY_CODES } from "@/lib/category";

const CATEGORIES = new Set<string>(CATEGORY_CODES);

/** World-board path for one wave's division. Masters does not fall through to Open. */
export function worldBoardHref(slug: string, category: string, sex: string): string {
  const division = readBoardDivision(category, sex);
  return `/board/${slug}?category=${division.category}&sex=${division.sex}`;
}

export function readBoardDivision(
  category: string | undefined,
  sex: string | undefined,
): { category: CategoryCode; sex: Sex } {
  const raw = category?.trim().toUpperCase().replace(/[\s-]+/g, "_") ?? "";
  // Season One divisions (items 9, 9b, 9c). "MASTERS" and "MASTERS40" stay aliases of Masters 40+.
  const parsed = raw === "MASTERS" || raw === "MASTERS40" ? "MASTERS_40" : raw === "SUB_18" ? "U18" : raw === "SUB_15" ? "U15" : raw;
  // A masters token must not be rewritten to Open. Unknown values stay Open Men only when absent or unrecognised.
  const categoryCode = (CATEGORIES.has(parsed) ? parsed : "OPEN") as CategoryCode;
  return { category: categoryCode, sex: sex === "W" ? "W" : "M" };
}
