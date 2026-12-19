import { isReservedHandle } from "@/lib/reserved-handles";

export function slugify(value: string): string {
  const base = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "athlete";
}

/** First free handle. Reserved site routes count as taken. */
export async function allocateHandle(
  name: string,
  taken: (handle: string) => Promise<boolean>,
): Promise<string> {
  const base = slugify(name);
  const candidate = isReservedHandle(base) ? `${base}-athlete`.slice(0, 48) : base;
  if (!(await taken(candidate)) && !isReservedHandle(candidate)) return candidate;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const next = `${candidate.slice(0, 42)}-${Math.random().toString(36).slice(2, 6)}`;
    if (!(await taken(next)) && !isReservedHandle(next)) return next;
  }
  return `${candidate.slice(0, 36)}-${Date.now().toString(36)}`;
}
